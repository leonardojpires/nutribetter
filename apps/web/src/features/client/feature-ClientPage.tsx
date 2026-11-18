import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { useSession } from '../auth/feature-SessionContext';
import { apiRequest } from '../../shared/api/shared-gateway';

interface Appointment {
  id: number;
  scheduledAt: string;
  nutritionistName: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REJECTED' | 'COMPLETED';
  rejectionReason: string | null;
}

interface Overview {
  upcoming: Appointment | null;
  history: Appointment[];
  preview: string | null;
}

const statuses = {
  PENDING: 'A aguardar confirmação',
  CONFIRMED: 'Confirmada',
  CANCELLED: 'Cancelada',
  REJECTED: 'Rejeitada',
  COMPLETED: 'Concluída',
};

const dateTime = new Intl.DateTimeFormat('pt-PT', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Lisbon',
});

export function ClientPage() {
  const { user, loading, error } = useSession();
  const client = user?.role === 'CLIENT' ? user : null;

  if (loading) return <main className="content-width client-area" role="status">A verificar a sessão…</main>;
  if (error) return <main className="content-width client-area" role="alert">{error}</main>;
  if (!user) return <Navigate to="/autenticacao" replace />;
  if (!client) return <Navigate to={user.role === 'ADMIN' ? '/administracao' : '/area-do-nutricionista'} replace />;

  return <ClientOverview key={client.id} name={client.name} email={client.email}
    questionnaireAnswered={client.questionnaireAnswered} />;
}

function ClientOverview({ name, email, questionnaireAnswered }: {
  name: string;
  email: string;
  questionnaireAnswered: boolean;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<Overview>('client', { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setOverview(data); })
      .catch(() => {
        if (!controller.signal.aborted) setError('Não foi possível carregar a tua área. Tenta novamente.');
      });
    return () => controller.abort();
  }, [refresh]);

  async function cancel(appointment: Appointment) {
    setCancelling(true);
    setError('');
    setNotice('');

    try {
      await apiRequest(`client/appointments/${appointment.id}/cancel`, { method: 'POST' });
      setNotice('A consulta foi cancelada.');
    } catch {
      setError('Não foi possível cancelar esta consulta. Vê se ainda está disponível.');
    } finally {
      dialog.current?.close();
      setShowDetails(false);
      setOverview(null);
      setRefresh((value) => value + 1);
      setCancelling(false);
    }
  }

  const upcoming = overview?.upcoming;

  return (
    <main className="content-width client-area">
      <header className="client-heading">
        <h1>Área do cliente</h1>
        <dl><div><dt>Nome</dt><dd>{name}</dd></div><div><dt>E-mail</dt><dd>{email}</dd></div></dl>
      </header>

      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {(!overview && !error) && <p role="status">A carregar as tuas consultas e o questionário…</p>}
      {!overview && error && <button className="dash-button" onClick={() => {
        setError('');
        setRefresh((value) => value + 1);
      }}>Tentar novamente</button>}

      {overview && <>
        <section className="client-card client-upcoming">
          <h2>Próxima consulta</h2>
          {upcoming ? <>
            <div className="client-booking">
              <div>
                <strong>{dateTime.format(new Date(upcoming.scheduledAt))}</strong>
                <p>{upcoming.nutritionistName} · {statuses[upcoming.status]}</p>
              </div>
              <div className="client-actions">
                <button className="dash-button" aria-expanded={showDetails} aria-controls="client-booking-details"
                  onClick={() => setShowDetails(!showDetails)}>{showDetails ? 'Ocultar detalhes' : 'Ver detalhes'}</button>
                <button className="dash-button client-cancel" onClick={() => dialog.current?.showModal()}>Cancelar consulta</button>
              </div>
            </div>
            <dl id="client-booking-details" className="client-details" hidden={!showDetails}>
              <div><dt>Nutricionista</dt><dd>{upcoming.nutritionistName}</dd></div>
              <div><dt>Data e hora de Lisboa</dt><dd>{dateTime.format(new Date(upcoming.scheduledAt))}</dd></div>
              <div><dt>Estado</dt><dd>{statuses[upcoming.status]}</dd></div>
            </dl>
            <dialog ref={dialog} className="delete-dialog" aria-labelledby="client-cancel-title"
              onCancel={(event) => { if (cancelling) event.preventDefault(); }}>
              <h3 id="client-cancel-title">Cancelar a consulta?</h3>
              <p>A consulta de {dateTime.format(new Date(upcoming.scheduledAt))} será cancelada.</p>
              <div className="client-actions">
                <button className="dash-button" autoFocus disabled={cancelling} onClick={() => dialog.current?.close()}>
                  Manter consulta
                </button>
                <button className="dash-danger" disabled={cancelling} onClick={() => void cancel(upcoming)}>
                  {cancelling ? 'A cancelar…' : 'Confirmar cancelamento'}
                </button>
              </div>
            </dialog>
          </> : <>
            <p>Não tens consultas programadas.</p>
            <Link className="action" to="/agendar">Agendar uma consulta</Link>
          </>}
        </section>

        <div className="client-columns">
          <section className="client-card">
            <h2>O teu questionário</h2>
            {overview.preview ? <p className="client-preview">{overview.preview}</p> : <>
              <p>{questionnaireAnswered ? 'O resumo do teu questionário não está disponível aqui.'
                : 'Quando responderes ao questionário, o teu resumo aparece aqui.'}</p>
              {!questionnaireAnswered && <Link to="/questionario">Responder ao questionário</Link>}
            </>}
          </section>
          <section className="client-card">
            <h2>Histórico de consultas</h2>
            {overview.history.length ? <ul className="client-history">
              {overview.history.map((item) => <li key={item.id}>
                <strong>{dateTime.format(new Date(item.scheduledAt))}</strong>
                <span>{item.nutritionistName} · {statuses[item.status]}</span>
                {item.status === 'REJECTED' && item.rejectionReason &&
                  <small>Motivo: {item.rejectionReason}</small>}
              </li>)}
            </ul> : <p>Ainda não tens consultas no histórico.</p>}
          </section>
        </div>
      </>}
    </main>
  );
}
