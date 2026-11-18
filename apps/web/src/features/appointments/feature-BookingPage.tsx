import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError, apiRequest, jsonRequest } from '../../shared/api/shared-gateway';
import { useSession } from '../auth/feature-SessionContext';

interface Slot { nutritionistId: number; nutritionistName: string; startsAt: string; endsAt: string }

function dateRange() {
  const from = new Date();
  from.setUTCHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setUTCDate(to.getUTCDate() + 15);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

function slotDate(value: string) {
  return new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Lisbon' }).format(new Date(value));
}
function slotTime(value: string) {
  return new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Lisbon' }).format(new Date(value));
}

export function BookingPage() {
  const { user } = useSession();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [nutritionistId, setNutritionistId] = useState('');
  const [selection, setSelection] = useState<Slot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  async function loadSlots() {
    setLoading(true);
    setError('');
    try {
      const range = dateRange();
      const result = await apiRequest<{ slots: Slot[] }>(`booking/availability?from=${range.from}&to=${range.to}`);
      setSlots(result.slots);
    } catch {
      setError('Não foi possível carregar os horários. Tenta novamente daqui a pouco.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadSlots(); }, []);

  async function reserve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await apiRequest<{ appointmentId: number }>('booking', jsonRequest('POST', {
        nutritionistId: selection.nutritionistId, name: form.get('name'), email: form.get('email'), startsAt: selection.startsAt,
      }));
      setConfirmed(true);
      setSelection(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Não foi possível concluir a marcação. Tenta novamente.');
      if (cause instanceof ApiError && cause.status === 409) {
        setSelection(null);
        void loadSlots();
      }
    } finally {
      setBusy(false);
    }
  }

  const nutritionists = new Map(slots.map((slot) => [String(slot.nutritionistId), slot.nutritionistName]));
  const grouped = slots.filter((slot) => String(slot.nutritionistId) === nutritionistId)
    .reduce<Record<string, Slot[]>>((groups, slot) => {
    const day = slotDate(slot.startsAt);
    (groups[day] ??= []).push(slot);
    return groups;
  }, {});

  return (
    <main className="booking-page content-width">
      <Link className="questionnaire-back" to="/">← Voltar ao início</Link>
      <section className="booking-card">
        <p className="eyebrow">Um espaço para ti</p>
        <h1>Vamos conversar sobre os teus objetivos?</h1>
        <p className="booking-intro">Escolhe um horário para uma primeira conversa com o nutricionista. Sem compromisso e ao teu ritmo.</p>
        <div className="booking-meta"><span>◷ 60 minutos</span><span>◎ Consulta online</span></div>
        {confirmed ? <div className="booking-confirm" role="status">
          <h2>Pedido de consulta enviado</h2>
          <p>O nutricionista irá confirmar a tua marcação por email.</p>
        </div> : <>
          {(nutritionists.size > 0 || nutritionistId) && (
            <label className="booking-professional">
              Nutricionista
              <select value={nutritionistId} disabled={busy || loading} onChange={(event) => {
                setNutritionistId(event.target.value);
                setSelection(null);
                setError('');
              }}>
                <option value="">Escolhe um nutricionista</option>
                {nutritionistId && !nutritionists.has(nutritionistId) &&
                  <option value={nutritionistId}>Profissional sem horários livres</option>}
                {Array.from(nutritionists, ([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          )}
          {nutritionistId && <h2>Horários disponíveis</h2>}
          {loading ? <p role="status">A carregar disponibilidades…</p> : Object.keys(grouped).length ? (
            <div className="booking-days">{Object.entries(grouped).map(([day, options]) => <section className="booking-day" key={day}>
              <h3>{day}</h3><div>{options.map((slot) => <button type="button" key={slot.startsAt}
                aria-pressed={selection?.startsAt === slot.startsAt} className="booking-slot" disabled={busy}
                onClick={() => { setSelection(slot); setError(''); }}>
                {slotTime(slot.startsAt)}
              </button>)}</div>
            </section>)}</div>
          ) : (nutritionistId || !nutritionists.size) && !error &&
            <p className="booking-empty">De momento não há horários disponíveis. Volta a consultar em breve.</p>}
          {selection && <form className="booking-form" onSubmit={reserve} aria-busy={busy}>
            <p>Horário escolhido: <strong>{slotDate(selection.startsAt)} às {slotTime(selection.startsAt)}</strong></p>
            <label>Nome<input key={user?.id ?? 'guest'} name="name" autoComplete="name" defaultValue={user?.name ?? ''} readOnly={Boolean(user)} maxLength={150} required /></label>
            <label>Email<input key={user?.id ?? 'guest'} name="email" type="email" autoComplete="email" defaultValue={user?.email ?? ''} readOnly={Boolean(user)} maxLength={255} required /></label>
            {error && <p role="alert">{error}</p>}
            <button className="action" disabled={busy}>{busy ? 'A enviar pedido…' : 'Pedir esta consulta'}</button>
          </form>}
          {!selection && error && <p role="alert">{error} <button className="text-action" onClick={() => void loadSlots()}>Tentar novamente</button></p>}
        </>}
        <p className="booking-demo">A consulta fica pendente até ser confirmada pelo nutricionista.</p>
      </section>
    </main>
  );
}
