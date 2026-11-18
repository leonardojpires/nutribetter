import { useState } from 'react';

const monthLabel = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' });
const dayLabel = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Lisbon' });
const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const times = Array.from({ length: 17 }, (_, index) => {
  const hour = String(9 + Math.floor(index / 2)).padStart(2, '0');
  return `${hour}:${index % 2 ? '30' : '00'}`;
}).filter((time) => {
  const minutes = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  return !(minutes < 14 * 60 && minutes + 60 > 12 * 60 + 30);
});

function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
}

function localInput(date: Date) {
  return `${dateKey(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function lisbonParts(date: Date) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).map(({ type, value }) => [type, value]));
}

export function AvailabilityCalendar({ start }: { start: string }) {
  const initial = start ? new Date(start) : new Date();
  const [selectedDay, setSelectedDay] = useState(start ? start.slice(0, 10) : '');
  const [time, setTime] = useState(start ? start.slice(11, 16) : '');
  const [month, setMonth] = useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1));
  const year = month.getFullYear();
  const index = month.getMonth();
  const offset = (month.getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const current = lisbonParts(new Date());
  const today = `${current.year}-${current.month}-${current.day}`;
  const currentTime = `${current.hour}:${current.minute}`;
  const visibleTimes = selectedDay === today ? times.filter((option) => option > currentTime) : times;
  const selectedTime = visibleTimes.includes(time) ? time : '';
  const startDate = selectedDay && selectedTime ? new Date(`${selectedDay}T${selectedTime}`) : null;
  const endDate = startDate ? new Date(startDate.getTime() + 60 * 60_000) : null;

  return (
    <div className="availability-picker">
      <div className="availability-selected">
        <span>Dia escolhido</span>
        <strong>{selectedDay ? dayLabel.format(new Date(`${selectedDay}T12:00`)) : 'Escolhe um dia no calendário'}</strong>
      </div>
      <div className="availability-month">
        <button type="button" aria-label="Mês anterior" onClick={() => setMonth(new Date(year, index - 1, 1))}>‹</button>
        <strong aria-live="polite">{monthLabel.format(month)}</strong>
        <button type="button" aria-label="Mês seguinte" onClick={() => setMonth(new Date(year, index + 1, 1))}>›</button>
      </div>
      <div className="availability-days" role="group" aria-label="Escolhe um dia">
        {weekdays.map((day) => <span key={day} aria-hidden="true">{day}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(year, index, i + 1);
          const day = dateKey(date);
          return <button key={day} type="button" aria-label={dayLabel.format(date)}
            aria-current={day === today ? 'date' : undefined} aria-pressed={day === selectedDay}
            disabled={day < today} onClick={() => setSelectedDay(day)}>{i + 1}</button>;
        })}
      </div>
      <label className="availability-time">Hora da consulta<select required value={selectedTime} onChange={(event) => setTime(event.target.value)}>
        <option value="">Seleciona uma hora</option>{visibleTimes.map((option) => <option key={option} value={option}>{option}</option>)}
      </select></label>
      <p id="availability-time-help" className="availability-duration">Formato 24 horas. Consultas de 60 minutos; sem marcações entre as 12:30 e as 14:00.</p>
      <input type="hidden" name="startsAt" value={startDate ? localInput(startDate) : ''} />
      <input type="hidden" name="endsAt" value={endDate ? localInput(endDate) : ''} />
    </div>
  );
}
