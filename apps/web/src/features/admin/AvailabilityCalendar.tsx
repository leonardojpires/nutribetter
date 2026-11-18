import { useState } from 'react';

const monthLabel = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' });
const dayLabel = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'full' });
const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
}

export function AvailabilityCalendar({ start, end }: { start: string; end: string }) {
  const [startDay, setStartDay] = useState(start.slice(0, 10));
  const [endDay, setEndDay] = useState(end.slice(0, 10));
  const [startTime, setStartTime] = useState(start.slice(11) || '09:00');
  const [endTime, setEndTime] = useState(end.slice(11) || '10:00');
  const [target, setTarget] = useState<'start' | 'end'>('start');
  const [month, setMonth] = useState(() => {
    const date = start ? new Date(start) : new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const year = month.getFullYear();
  const index = month.getMonth();
  const offset = (month.getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const today = dateKey(new Date());
  const startsAt = startDay && startTime ? `${startDay}T${startTime}` : '';
  const endsAt = endDay && endTime ? `${endDay}T${endTime}` : '';

  function pick(day: string) {
    if (target === 'start') {
      setStartDay(day);
      if (!endDay || endDay < day) setEndDay(day);
      setTarget('end');
    } else {
      setEndDay(day);
      if (!startDay || startDay > day) setStartDay(day);
    }
  }

  function show(day: string) {
    if (day) {
      const date = new Date(`${day}T12:00`);
      setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  }

  return (
    <div className="availability-picker">
      <div className="availability-range" aria-label="Data a selecionar">
        <button type="button" aria-pressed={target === 'start'} onClick={() => { setTarget('start'); show(startDay); }}>
          <span>Início</span><strong>{startDay ? dayLabel.format(new Date(`${startDay}T12:00`)) : 'Escolher dia'}</strong>
        </button>
        <button type="button" aria-pressed={target === 'end'} onClick={() => { setTarget('end'); show(endDay); }}>
          <span>Fim</span><strong>{endDay ? dayLabel.format(new Date(`${endDay}T12:00`)) : 'Escolher dia'}</strong>
        </button>
      </div>
      <div className="availability-month">
        <button type="button" aria-label="Mês anterior" onClick={() => setMonth(new Date(year, index - 1, 1))}>‹</button>
        <strong aria-live="polite">{monthLabel.format(month)}</strong>
        <button type="button" aria-label="Mês seguinte" onClick={() => setMonth(new Date(year, index + 1, 1))}>›</button>
      </div>
      <div className="availability-days" role="group" aria-label="Dias do mês">
        {weekdays.map((day) => <span key={day} aria-hidden="true">{day}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(year, index, i + 1);
          const day = dateKey(date);
          const selected = day === startDay || day === endDay;
          return (
            <button key={day} type="button" aria-label={dayLabel.format(date)}
              aria-current={day === today ? 'date' : undefined} aria-pressed={selected}
              className={day > startDay && day < endDay && startDay ? 'in-range' : undefined}
              onClick={() => pick(day)}>{i + 1}</button>
          );
        })}
      </div>
      <div className="availability-hours">
        <label>Hora de início<input type="time" step={1} required value={startTime}
          onChange={(event) => setStartTime(event.target.value)} /></label>
        <label>Hora de fim<input type="time" step={1} required value={endTime}
          onChange={(event) => setEndTime(event.target.value)} /></label>
      </div>
      <input type="hidden" name="startsAt" value={startsAt} />
      <input type="hidden" name="endsAt" value={endsAt} />
    </div>
  );
}
