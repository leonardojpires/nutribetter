import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { adminApi, type Item } from '../../shared/api/shared-admin';

const questions: Record<string, string> = {
  goal: 'Objetivo',
  routine: 'Desafio da rotina',
  meals: 'Frequência de refeições preparadas em casa',
  breakfast: 'Hábitos ao pequeno-almoço',
};

export function assessmentPreview(item: Item): string {
  if (typeof item.reportPreview === 'string' && item.reportPreview.trim()) return item.reportPreview.trim();
  if (typeof item.aiReport === 'string' && item.aiReport.trim()) {
    const firstParagraph = item.aiReport.trim().split(/\r?\n\s*\r?\n/, 1)[0];
    return firstParagraph.length > 320 ? `${firstParagraph.slice(0, 317).trimEnd()}…` : firstParagraph;
  }
  return 'Ainda não há resumo para esta avaliação.';
}

export function readAnswers(value: unknown): [string, unknown][] {
  try {
    const answers: unknown = typeof value === 'string' ? JSON.parse(value) : value;
    return answers && typeof answers === 'object' && !Array.isArray(answers) ? Object.entries(answers) : [];
  } catch {
    return [];
  }
}

function Answer({ value }: { value: unknown }) {
  if (Array.isArray(value)) return <ul>{value.map((entry, index) => <li key={index}><Answer value={entry} /></li>)}</ul>;
  if (value && typeof value === 'object') return <dl>
    {Object.entries(value).map(([key, entry]) => <div key={key}><dt>{key}</dt><dd><Answer value={entry} /></dd></div>)}
  </dl>;
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '—';
}

export function AssessmentDetails({ id, backPath }: { id: number; backPath: string }) {
  const [details, setDetails] = useState<{ assessment: Item; lead: Item } | null>(null);
  const [failed, setFailed] = useState(false);
  const validId = Number.isSafeInteger(id) && id > 0;

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();

    async function load() {
      try {
        const { item: assessment } = await adminApi.read('lead-assessments', id, controller.signal);
        const { item: lead } = await adminApi.read('leads', Number(assessment.leadId), controller.signal);
        if (!controller.signal.aborted) setDetails({ assessment, lead });
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }

    void load();
    return () => controller.abort();
  }, [id, validId]);

  const answers = readAnswers(details?.assessment.answers);
  const conversion = details ? { NEW: 'Novo', CONTACTED: 'Contactado', CONVERTED: 'Convertido' }[
    String(details.lead.status) as 'NEW' | 'CONTACTED' | 'CONVERTED'
  ] : undefined;

  return (
    <section className="dash-resource assessment-details" aria-labelledby="assessment-title">
      <Link className="dash-button" to={backPath}>Voltar às avaliações</Link>
      <h2 id="assessment-title">{details ? String(details.lead.name ?? 'Avaliação') : 'Avaliação'}</h2>
      {failed || !validId ? <p role="alert">Não foi possível encontrar esta avaliação.</p> :
        !details ? <p role="status">A carregar a avaliação…</p> : <>
          <section className="dash-record-view">
            <h3>Contacto</h3>
            <dl className="dash-details">
              <div><dt>E-mail</dt><dd>{String(details.lead.email ?? '—')}</dd></div>
              <div><dt>Estado</dt><dd>{conversion ?? '—'}</dd></div>
              <div><dt>Consentimento de marketing</dt><dd>{details.lead.marketingConsent ? 'Sim' : 'Não'}</dd></div>
            </dl>
          </section>
          <section className="dash-record-view">
            <h3>Respostas ao questionário</h3>
            {answers.length ? <dl className="dash-details">
              {answers.map(([key, value]) => <div key={key}>
                <dt>{questions[key] ?? key.replace(/[_-]+/g, ' ')}</dt><dd><Answer value={value} /></dd>
              </div>)}
            </dl> : <p>Não há respostas registadas.</p>}
          </section>
          <section className="dash-record-view">
            <h3>Relatório educativo</h3>
            <p className="assessment-report">{String(details.assessment.aiReport ?? 'Ainda não há relatório para esta avaliação.')}</p>
          </section>
        </>}
    </section>
  );
}
