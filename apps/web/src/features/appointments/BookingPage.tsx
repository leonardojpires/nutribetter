import { useState } from 'react';
import { Link } from 'react-router';

const days = [
  { label: 'Terça, 24 jun', slots: ['09:30', '11:00', '15:30'] },
  { label: 'Quinta, 26 jun', slots: ['10:00', '14:00', '16:30'] },
  { label: 'Sexta, 27 jun', slots: ['09:00', '12:00'] },
];

export function BookingPage() {
  const [selection, setSelection] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  return (
    <main className="booking-page content-width">
      <Link className="questionnaire-back" to="/">← Voltar ao início</Link>
      <section className="booking-card">
        <p className="eyebrow">Um espaço para ti</p>
        <h1>Vamos conversar sobre os teus objetivos?</h1>
        <p className="booking-intro">Escolhe um horário para uma primeira conversa com o nutricionista. Sem compromisso e ao teu ritmo.</p>
        <div className="booking-meta"><span>◷ 30 minutos</span><span>◎ Consulta online</span></div>
        <h2>Horários disponíveis</h2>
        <div className="booking-days">{days.map((day) => <section className="booking-day" key={day.label}>
          <h3>{day.label}</h3><div>{day.slots.map((slot) => {
            const value = `${day.label} · ${slot}`;
            return <button type="button" key={slot} aria-pressed={selection === value} className="booking-slot"
              onClick={() => { setSelection(value); setConfirmed(false); }}>{slot}</button>;
          })}</div>
        </section>)}</div>
        {selection && <div className="booking-confirm">{confirmed
          ? <p role="status">Horário selecionado. Em breve poderás concluir a marcação.</p>
          : <><p>Selecionaste <strong>{selection}</strong>.</p><button className="action" onClick={() => setConfirmed(true)}>Escolher este horário</button></>}
        </div>}
        <p className="booking-demo">Esta página é uma demonstração. A marcação ainda não fica registada.</p>
      </section>
    </main>
  );
}
