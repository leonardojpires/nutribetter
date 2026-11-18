import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, NavLink, useParams } from 'react-router';
import { apiRequest, ApiError, jsonRequest } from '../../shared/api/shared-gateway';
import { useSession } from '../auth/feature-SessionContext';

interface Account {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

interface AccountPage {
  items: Account[];
  nextAfter: number | null;
}

export function AccountsDashboard() {
  const { user, loading, error } = useSession();
  const { section } = useParams();
  if (loading || error) return <main className="content-width dash-empty" role="status">{error || 'A verificar a sessão…'}</main>;
  if (!user) return <Navigate to="/autenticacao" replace />;
  if (user.role !== 'ADMIN') return <main className="content-width dash-empty">Área reservada à administração.</main>;
  if (section !== 'utilizadores' && section !== 'nutricionistas') return <Navigate to="/administracao/utilizadores" replace />;

  return <main className="dashboard content-width">
    <header className="dash-header"><h1>Administração</h1></header>
    <div className="dash-layout">
      <nav className="dash-nav" aria-label="Gestão de contas">
        <NavLink to="/administracao/utilizadores">Utilizadores</NavLink>
        <NavLink to="/administracao/nutricionistas">Nutricionistas</NavLink>
      </nav>
      <AccountPanel key={`${user.id}:${section}`} nutritionists={section === 'nutricionistas'} />
    </div>
  </main>;
}

function AccountPanel({ nutritionists }: { nutritionists: boolean }) {
  const path = nutritionists ? 'accounts/nutritionists' : 'accounts/clients';
  const [page, setPage] = useState<AccountPage | null>(null);
  const [cursors, setCursors] = useState([0]);
  const [refresh, setRefresh] = useState(0);
  const [detail, setDetail] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const after = cursors[cursors.length - 1];

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<AccountPage>(`${path}?after=${after}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setPage(data); })
      .catch(() => { if (!controller.signal.aborted) setError('Não foi possível carregar as contas.'); });
    return () => controller.abort();
  }, [path, after, refresh]);

  useEffect(() => {
    if (deleting) dialog.current?.showModal();
  }, [deleting]);

  async function view(accountId: number) {
    setBusy(true);
    setError('');
    try {
      const { item } = await apiRequest<{ item: Account }>(`${path}/${accountId}`);
      setDetail(item);
    } catch {
      setError('Não foi possível abrir os detalhes desta conta.');
    } finally {
      setBusy(false);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(path, jsonRequest('POST', data));
      setCreating(false);
      setNotice('Conta de nutricionista criada.');
      setRefresh((value) => value + 1);
    } catch (error) {
      setError(error instanceof ApiError && error.status === 409
        ? 'Já existe uma conta com este e-mail.' : 'Não foi possível criar a conta. Revê os dados.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`${path}/${deleting.id}`, { method: 'DELETE' });
      if (detail?.id === deleting.id) setDetail(null);
      if (page?.items.length === 1 && after) setCursors(cursors.slice(0, -1));
      setNotice('Conta eliminada.');
      setRefresh((value) => value + 1);
    } catch {
      setError('Não foi possível eliminar a conta.');
    } finally {
      setBusy(false);
      dialog.current?.close();
      setDeleting(null);
    }
  }

  return <section className="dash-resource" aria-labelledby="accounts-title">
    <div className="dash-heading">
      <h2 id="accounts-title">{nutritionists ? 'Nutricionistas' : 'Utilizadores'}</h2>
      {nutritionists && !creating && <button className="dash-primary" disabled={busy} onClick={() => setCreating(true)}>
        Criar nutricionista
      </button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {creating && <form className="dash-editor" onSubmit={create}>
      <h3>Nova conta de nutricionista</h3>
      <fieldset disabled={busy}>
        <label>Nome<input name="name" maxLength={150} required /></label>
        <label>E-mail<input name="email" type="email" maxLength={255} required /></label>
        <label>Palavra-passe<input name="password" type="password" autoComplete="new-password"
          minLength={12} maxLength={128} required /></label>
        <small>Usa pelo menos 12 caracteres.</small>
      </fieldset>
      <div className="dash-actions">
        <button className="dash-primary" disabled={busy}>Guardar</button>
        <button className="dash-button" type="button" disabled={busy} onClick={() => setCreating(false)}>Cancelar</button>
      </div>
    </form>}
    {detail && <section className="dash-record-view">
      <header><h3>{detail.name}</h3><button className="dash-button" onClick={() => setDetail(null)}>Fechar</button></header>
      <dl className="dash-details">
        <div><dt>E-mail</dt><dd>{detail.email}</dd></div>
        <div><dt>Conta criada em</dt><dd>{new Date(detail.createdAt).toLocaleDateString('pt-PT', { timeZone: 'Europe/Lisbon' })}</dd></div>
      </dl>
    </section>}
    {!page ? !error && <p role="status">A carregar contas…</p> : page.items.length ? <>
      <ul className="dash-list">{page.items.map((account) => <li key={account.id}>
        <div><strong>{account.name}</strong><p>{account.email}</p></div>
        <div className="dash-actions">
          <button className="dash-button" disabled={busy} onClick={() => void view(account.id)}>Ver detalhes</button>
          <button className="dash-button client-cancel" disabled={busy} onClick={() => setDeleting(account)}>Eliminar</button>
        </div>
      </li>)}</ul>
      {(after > 0 || page.nextAfter !== null) && <nav className="dash-actions" aria-label="Paginação das contas">
        <button className="dash-button" disabled={!after || busy} onClick={() => {
          setPage(null); setError(''); setCursors(cursors.slice(0, -1));
        }}>Anterior</button>
        <button className="dash-button" disabled={page.nextAfter === null || busy} onClick={() => {
          if (page.nextAfter === null) return;
          setPage(null); setError(''); setCursors([...cursors, page.nextAfter]);
        }}>Seguinte</button>
      </nav>}
    </> : <p>Ainda não há contas nesta secção.</p>}
    <dialog ref={dialog} className="delete-dialog" aria-labelledby="delete-account-title"
      onCancel={(event) => { if (busy) event.preventDefault(); }} onClose={() => setDeleting(null)}>
      <h3 id="delete-account-title">Eliminar {deleting?.name}?</h3>
      <p>As consultas e os registos associados também serão eliminados. Esta ação não pode ser anulada.</p>
      <div className="dash-actions">
        <button className="dash-button" disabled={busy} autoFocus onClick={() => dialog.current?.close()}>Manter conta</button>
        <button className="dash-danger" disabled={busy} onClick={() => void remove()}>{busy ? 'A eliminar…' : 'Eliminar conta'}</button>
      </div>
    </dialog>
  </section>;
}
