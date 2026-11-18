import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, useParams } from 'react-router';
import { adminApi, type Item, type Page, type Resource } from '../../shared/api/shared-admin';
import { ApiError } from '../../shared/api/shared-gateway';
import { useSession } from '../auth/feature-SessionContext';
import { sections, type Field } from './feature-resources';
import { AvailabilityCalendar } from './feature-AvailabilityCalendar';
import { AssessmentDetails, assessmentPreview, readAnswers } from './feature-AssessmentDetails';
import { questions } from '../questionnaire/feature-questions';

function IconButton({ icon, label, danger = false, disabled, onClick }: {
  icon: 'view' | 'edit' | 'delete' | 'close';
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const paths = {
    view: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    edit: <><path d="m14 5 5 5" /><path d="M4 20 5.5 15 16 4.5a2.1 2.1 0 0 1 3 3L8.5 18Z" /></>,
    delete: <><path d="M4 7h16" /><path d="M10 11v6M14 11v6" /><path d="m5 7 1 13h12l1-13M9 7V4h6v3" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
  };
  return <button type="button" className={`dash-icon-button${danger ? ' danger' : ''}`} aria-label={label}
    title={label} disabled={disabled} onClick={onClick}>
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[icon]}</svg>
  </button>;
}

function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Não foi possível carregar ou guardar a informação. Verifica a ligação e tenta novamente.';
}

function formValue(field: Field, value: unknown): string {
  if (value == null) return '';
  if (field.type === 'datetime-local') {
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return '';
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  }
  return String(value);
}

function readForm(form: HTMLFormElement, fields: Field[], current?: Item | null) {
  const data = new FormData(form);
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = String(data.get(field.key) ?? '').trim();
    if (field.type === 'checkbox') body[field.key] = data.has(field.key);
    else if (field.type === 'datetime-local') {
      if (!raw && (field.key === 'startsAt' || field.key === 'endsAt')) {
        throw new ApiError(400, 'Escolhe o dia e a hora de início e de fim.');
      }
      const date = new Date(raw);
      if (Number.isNaN(date.getTime())) throw new ApiError(400, 'Indica uma data e hora válidas.');
      const previous = current?.[field.key];
      const localTime = raw.length === 16 ? `${raw}:00` : raw;
      body[field.key] = typeof previous === 'string' && localTime === formValue(field, previous)
        ? previous : date.toISOString();
    } else if (field.type === 'number') body[field.key] = Number(raw);
    else if (field.type === 'answers') {
      const answers = Object.fromEntries(readAnswers(current?.[field.key]));
      for (const question of questions) {
        const answer = data.get(`answer-${question.key}`);
        if (typeof answer === 'string' && answer) answers[question.key] = answer;
        else if (typeof answers[question.key] === 'string') delete answers[question.key];
      }
      body[field.key] = answers;
    } else body[field.key] = field.optional && !raw ? null : raw;
  }
  if (typeof body.startsAt === 'string' && typeof body.endsAt === 'string' && body.startsAt >= body.endsAt) {
    throw new ApiError(400, 'Escolhe um fim posterior ao início.');
  }
  return body;
}

const relationResources: Record<string, Resource> = { clientId: 'clients', appointmentId: 'appointments', leadId: 'leads' };

function RelationPicker({ field, value }: { field: Field; value: string }) {
  const [selectedValue, setSelectedValue] = useState(value);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const items: Item[] = [];
      let after: number | null = 0;
      while (after !== null) {
        const page: Page = await adminApi.list(relationResources[field.key], after, controller.signal);
        items.push(...(field.key === 'appointmentId'
          ? page.items.filter((item) => item.status === 'COMPLETED')
          : page.items));
        after = page.nextAfter;
      }
      setItems(items);
    }
    void load().catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [field.key]);
  const availableValue = items.some((item) => String(item.id) === selectedValue) ? selectedValue : '';
  const placeholder = loading ? 'A carregar…' : failed ? 'Não foi possível carregar as opções'
    : field.key === 'appointmentId' && !items.length ? 'Sem consultas concluídas' : 'Selecionar';

  return <select name={field.key} required value={availableValue} onChange={(event) => setSelectedValue(event.target.value)}>
    <option value="">{placeholder}</option>
    {items.map((item) => <option key={item.id} value={item.id}>{item.scheduledAt
      ? `${item.clientName ?? 'Cliente'} · ${new Date(String(item.scheduledAt)).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon' })}`
      : String(item.name ?? 'Sem nome')}</option>)}
  </select>;
}

function fieldDisplay(field: Field, item: Item) {
  if (field.key === 'clientId') return String(item.clientName ?? 'Cliente');
  if (field.key === 'leadId') return String(item.leadName ?? 'Contacto');
  if (field.key === 'appointmentId') return displayValue({ ...field, type: 'datetime-local' }, item.appointmentDate);
  return displayValue(field, item[field.key]);
}

function Editor({ resource, fields, item, busy, onSubmit, onClose }: {
  resource: Resource;
  fields: Field[];
  item: Item | null;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  return (
    <form className="dash-editor" onSubmit={onSubmit}>
      <h3>{item ? 'Editar registo' : 'Novo registo'}</h3>
      <fieldset disabled={busy}>
        {resource === 'availability' ? (
          <AvailabilityCalendar start={formValue(fields[0], item?.startsAt)} />
        ) : fields.map((field) => field.type === 'answers' ? (
          <AssessmentAnswerFields key={field.key} title={field.label} value={item?.[field.key]} />
        ) : (
          <label key={field.key} className={field.type === 'checkbox' ? 'dash-check' : undefined}>
            {field.label}
            {relationResources[field.key] ? <RelationPicker field={field} value={formValue(field, item?.[field.key])} /> : field.options ? (
              <select name={field.key} defaultValue={formValue(field, item?.[field.key]) || field.options[0][0]}>
                {field.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            ) : field.type === 'textarea' ? (
              <textarea name={field.key} rows={4} required={!field.optional} maxLength={field.max}
                defaultValue={formValue(field, item?.[field.key])} />
            ) : field.type === 'checkbox' ? (
              <input name={field.key} type="checkbox" defaultChecked={Boolean(item?.[field.key])} />
            ) : (
              <input name={field.key} type={field.type ?? 'text'} required={!field.optional}
                maxLength={field.max} min={field.type === 'number' ? 1 : undefined}
                step={field.type === 'datetime-local' ? 1 : undefined}
                defaultValue={formValue(field, item?.[field.key])} />
            )}
          </label>
        ))}
      </fieldset>
      {fields.some((field) => field.type === 'datetime-local') && <p>As horas seguem o fuso horário do teu dispositivo.</p>}
      <div className="dash-actions">
        <button className="dash-primary" disabled={busy}>{busy ? 'A guardar…' : 'Guardar'}</button>
        <button type="button" className="dash-button" disabled={busy} onClick={onClose}>Cancelar</button>
      </div>
    </form>
  );
}

function AssessmentAnswerFields({ title, value }: { title: string; value: unknown }) {
  const answers = Object.fromEntries(readAnswers(value));

  return <fieldset className="assessment-answer-fields">
    <legend>{title}</legend>
    {questions.map(({ key, title, options }) => {
      const previous = answers[key];
      const selected = typeof previous === 'string' ? previous : '';

      return <label key={key}>
        {title}
        <select name={`answer-${key}`} defaultValue={selected}>
          <option value="">Sem resposta</option>
          {selected && !options.includes(selected) && <option value={selected}>{selected}</option>}
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>;
    })}
  </fieldset>;
}

function displayValue(field: Field, value: unknown) {
  if (value == null || value === '') return '—';
  if (field.type === 'datetime-local') return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Lisbon',
  }).format(new Date(String(value)));
  if (field.type === 'checkbox') return value ? 'Sim' : 'Não';
  return field.options?.find(([key]) => key === value)?.[1] ?? String(value);
}

function DeleteDialog({ resource, busy, onConfirm, onCancel }: {
  resource: Resource;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = document.querySelector<HTMLDialogElement>('.delete-dialog');
    dialog?.showModal();
    dialog?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && busy) event.preventDefault();
    }
    dialog?.addEventListener('keydown', onKeyDown);
    return () => {
      dialog?.removeEventListener('keydown', onKeyDown);
      if (dialog?.open) dialog.close();
      previous?.focus();
    };
  }, [busy]);

  return (
    <dialog className="delete-dialog" aria-labelledby="delete-title"
      onCancel={(event) => { if (busy) event.preventDefault(); else onCancel(); }}
      onClick={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
      <h3 id="delete-title">Eliminar este registo?</h3>
      <p>{resource === 'leads'
        ? 'As avaliações associadas também serão eliminadas. Esta ação não pode ser anulada.'
        : resource === 'clients'
          ? 'As consultas e os acompanhamentos deste cliente também serão eliminados. Esta ação não pode ser anulada.'
          : resource === 'appointments'
            ? 'Os acompanhamentos desta consulta também serão eliminados. Esta ação não pode ser anulada.'
            : 'Esta ação não pode ser anulada.'}</p>
      <div className="dash-actions">
        <button className="dash-danger" disabled={busy} onClick={onConfirm}>{busy ? 'A eliminar…' : 'Eliminar registo'}</button>
        <button className="dash-button" data-cancel disabled={busy} onClick={onCancel}>Cancelar</button>
      </div>
    </dialog>
  );
}

function RejectDialog({ busy, onConfirm, onCancel }: {
  busy: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return <dialog ref={dialog} className="delete-dialog" aria-labelledby="reject-title"
    onCancel={(event) => { if (busy) event.preventDefault(); else onCancel(); }}>
    <form className="dash-editor" onSubmit={(event) => {
      event.preventDefault();
      const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
      if (reason) onConfirm(reason);
    }}>
      <h3 id="reject-title">Rejeitar consulta?</h3>
      <p>Explica ao cliente o motivo da rejeição.</p>
      <fieldset disabled={busy}>
        <label>Motivo da rejeição<textarea name="reason" rows={4} maxLength={1000} required /></label>
      </fieldset>
      <div className="dash-actions">
        <button className="dash-danger" disabled={busy}>{busy ? 'A guardar…' : 'Rejeitar consulta'}</button>
        <button type="button" className="dash-button" disabled={busy} onClick={onCancel}>Voltar</button>
      </div>
    </form>
  </dialog>;
}

function ResourceView({ resource }: { resource: Resource }) {
  const section = sections[resource];
  const [page, setPage] = useState<Page | null>(null);
  const [cursors, setCursors] = useState([0]);
  const [revision, setRevision] = useState(0);
  const [listError, setListError] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [editor, setEditor] = useState<Item | null>();
  const [selected, setSelected] = useState<number | null>(null);
  const [detail, setDetail] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [rejecting, setRejecting] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);

  async function changeStatus(item: Item, status: string, rejectionReason: string | null = null) {
    setStatusSaving(true);
    try {
      const { item: updated } = await adminApi.save('appointments', item.id, { status, rejectionReason });
      setPage((current) => current && { ...current, items: current.items.map((row) => row.id === updated.id ? updated : row) });
      setToast({ type: 'success', message: 'Estado da consulta atualizado.' });
    } catch (error) {
      setToast({ type: 'error', message: errorMessage(error) });
    } finally {
      setStatusSaving(false);
    }
  }

  async function rejectAppointment(reason: string) {
    if (!rejecting) return;
    await changeStatus(rejecting, 'REJECTED', reason);
    setRejecting(null);
  }
  const after = cursors[cursors.length - 1];

  useEffect(() => {
    const controller = new AbortController();
    adminApi.list(resource, after, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setPage(result); })
      .catch((error) => { if (!controller.signal.aborted) setListError(errorMessage(error)); });
    return () => controller.abort();
  }, [resource, after, revision]);

  useEffect(() => {
    if (selected === null) return;
    const controller = new AbortController();
    adminApi.read(resource, selected, controller.signal)
      .then(({ item }) => { if (!controller.signal.aborted) setDetail(item); })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setToast({ type: 'error', message: errorMessage(error) });
          setSelected(null);
        }
      });
    return () => controller.abort();
  }, [resource, selected]);

  function reload() {
    setPage(null);
    setListError('');
    setRevision((value) => value + 1);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setToast(null);
    try {
      const body = readForm(event.currentTarget, section.fields, editor);
      setBusy(true);
      const { item } = await adminApi.save(resource, editor?.id, body);
      setToast({ type: 'success', message: editor ? 'Alterações guardadas.' : 'Registo criado.' });
      setEditor(undefined);
      setDetail(item);
      setSelected(item.id);
      reload();
    } catch (error) {
      setToast({ type: 'error', message: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleting || busy) return;
    setToast(null);
    setBusy(true);
    try {
      await adminApi.remove(resource, deleting.id);
      setDeleting(null);
      setToast({ type: 'success', message: 'Registo eliminado.' });
      if (page?.items.length === 1 && after > 0) setCursors(cursors.slice(0, -1));
      reload();
    } catch (error) {
      setToast({ type: 'error', message: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  function open(item: Item | null) {
    setToast(null);
    setDetail(null);
    setDeleting(null);
    setEditor(item === null ? null : undefined);
    setSelected(item?.id ?? null);
  }

  return (
    <section className="dash-resource" aria-labelledby="resource-title">
      <div className="dash-heading">
        <div><h2 id="resource-title">{section.label}</h2><p>{section.description}</p></div>
        {resource !== 'lead-assessments' && resource !== 'clients' &&
          <button className="dash-primary" disabled={busy} onClick={() => open(null)}>Criar registo</button>}
      </div>
      {toast && <div className={`dash-toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
        <span>{toast.message}</span>
        <button className="toast-close" aria-label="Fechar notificação" onClick={() => setToast(null)}>×</button>
      </div>}
      {editor !== undefined && <Editor key={editor?.id ?? 'new'} resource={resource} fields={section.fields} item={editor}
        busy={busy} onSubmit={save} onClose={() => { setEditor(undefined); setToast(null); }} />}
      {rejecting && <RejectDialog busy={statusSaving} onConfirm={(reason) => void rejectAppointment(reason)}
        onCancel={() => setRejecting(null)} />}
      {selected !== null && (
        <section className="dash-record-view" aria-label="Detalhes do registo">
          <header><h3>{resource === 'appointments' && detail ? String(detail.clientName ?? 'Consulta') : 'Detalhes do registo'}</h3><div className="dash-actions">
            {detail && resource !== 'clients' && !(resource === 'appointments' && detail.status === 'CANCELLED') &&
              <IconButton icon="edit" label="Editar registo" onClick={() => { setEditor(detail); setSelected(null); }} />}
            <IconButton icon="close" label="Fechar registo" onClick={() => setSelected(null)} />
          </div></header>
          {detail ? (
            <dl className="dash-details">
              {section.fields.map((field) => <div key={field.key}><dt>{field.label}</dt><dd>{fieldDisplay(field, detail)}</dd></div>)}
            </dl>
          ) : <p role="status">A carregar o registo…</p>}
        </section>
      )}      {deleting && <DeleteDialog resource={resource} busy={busy} onConfirm={() => void remove()}
        onCancel={() => setDeleting(null)} />}
      {listError ? (
        <div className="dash-empty"><p>{listError}</p><button className="dash-button" onClick={reload}>Tentar novamente</button></div>
      ) : !page ? (
        <p className="dash-empty" role="status">A carregar registos…</p>
      ) : page.items.length === 0 ? (
        <p className="dash-empty">Ainda não há registos nesta página.</p>
      ) : (
        <ul className="dash-list" aria-label={section.label}>
          {page.items.filter((item) => item.id !== selected).map((item) => (
            <li key={item.id} className={resource === 'appointments' ? 'appointment-row'
              : resource === 'lead-assessments' ? 'assessment-row' : undefined}>
              <div>
                <strong>{fieldDisplay(section.fields[0], item)}</strong>
                <p className={resource === 'lead-assessments' ? 'assessment-preview' : undefined}>
                  {resource === 'lead-assessments' ? assessmentPreview(item) : fieldDisplay(section.fields[1], item)}
                </p>
                {resource === 'appointments' && item.status === 'REJECTED' && typeof item.rejectionReason === 'string' &&
                  <p className="appointment-rejection-reason">Motivo: {String(item.rejectionReason)}</p>}
              </div>
              <div className="dash-actions">
                {resource === 'appointments' && <select className="appointment-status" data-status={String(item.status)}
                  aria-label={`Estado da consulta de ${item.clientName ?? 'cliente'}`} value={String(item.status)}
                  disabled={busy || statusSaving || item.status === 'CANCELLED'} onChange={(event) => {
                    if (event.target.value === 'REJECTED') setRejecting(item);
                    else void changeStatus(item, event.target.value);
                  }}>
                  {item.status === 'CANCELLED' && <option value="CANCELLED">Cancelada pelo cliente</option>}
                  {section.fields.find((field) => field.key === 'status')?.options?.map(([value, label]) =>
                    <option key={value} value={value}>{label}</option>)}
                </select>}
                {resource === 'lead-assessments' ? <>
                  <Link className="dash-button" to={`${dashboardPath}/avaliacoes/${item.id}`}>Ver detalhes</Link>
                  <IconButton icon="edit" label="Editar avaliação" disabled={busy} onClick={() => {
                    setEditor(item);
                    setSelected(null);
                  }} />
                </> : <IconButton icon="view" label="Abrir registo" disabled={busy || statusSaving} onClick={() => open(item)} />}
                {resource !== 'clients' && <IconButton icon="delete" label="Eliminar registo" danger disabled={busy || statusSaving} onClick={() => {
                  open(item);
                  setSelected(null);
                  setDeleting(item);
                }} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      {page && (after > 0 || page.nextAfter !== null) && (
        <nav className="dash-actions" aria-label="Paginação">
          <button className="dash-button" disabled={after === 0 || busy} onClick={() => {
            setPage(null); setCursors(cursors.slice(0, -1));
          }}>Anterior</button>
          <button className="dash-button" disabled={page.nextAfter === null || busy} onClick={() => {
            if (page.nextAfter === null) return;
            setPage(null); setCursors([...cursors, page.nextAfter]);
          }}>Seguinte</button>
        </nav>
      )}
    </section>
  );
}

const sectionPaths: Record<Resource, string> = {
  appointments: 'consultas',
  clients: 'clientes',
  'follow-ups': 'acompanhamentos',
  availability: 'disponibilidade',
  leads: 'contactos',
  'lead-assessments': 'avaliacoes',
};

const dashboardPath = '/area-do-nutricionista';

export function Dashboard() {
  const { user, loading, error } = useSession();
  const { section, assessmentId } = useParams();
  const resource = assessmentId ? 'lead-assessments'
    : (Object.keys(sectionPaths) as Resource[]).find((key) => sectionPaths[key] === section);
  if (loading || error) return <main className="content-width dash-empty" role="status">{error || 'A verificar a sessão…'}</main>;
  if (!user) return <Navigate to="/autenticacao" replace />;
  if (user.role !== 'NUTRITIONIST') return <main className="content-width dash-empty">Área reservada ao nutricionista.</main>;
  if (!resource) return <Navigate to={`${dashboardPath}/consultas`} replace />;

  return (
    <main className="dashboard content-width">
      <header className="dash-header"><h1>Área do nutricionista</h1></header>
      <div className="dash-layout">
        <nav className="dash-nav" aria-label="Gestão do consultório">
          {(Object.keys(sections) as Resource[]).map((key) => (
            <NavLink key={key} to={`${dashboardPath}/${sectionPaths[key]}`}>{sections[key].label}</NavLink>
          ))}
        </nav>
        {assessmentId ? <AssessmentDetails key={assessmentId} id={Number(assessmentId)}
          backPath={`${dashboardPath}/avaliacoes`} />
          : <ResourceView key={`${user.id}:${resource}`} resource={resource} />}
      </div>
    </main>
  );
}
