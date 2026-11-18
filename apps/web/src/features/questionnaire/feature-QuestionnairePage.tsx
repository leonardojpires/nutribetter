import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError, apiRequest, jsonRequest } from '../../shared/api/shared-gateway';
import { useSession } from '../auth/feature-SessionContext';

const questions = [
  { key: 'goal', title: 'O que gostarias de melhorar?', options: ['Ter mais energia ao longo do dia', 'Organizar melhor as refeições', 'Sentir-me mais à vontade com as minhas escolhas', 'Criar hábitos mais consistentes'] },
  { key: 'routine', title: 'Qual é o maior desafio na tua rotina?', options: ['Encontrar tempo para cozinhar', 'Saber o que escolher quando como fora', 'Planear as refeições da semana', 'Manter uma rotina nos dias mais ocupados'] },
  { key: 'meals', title: 'Quantas vezes por semana preparas uma refeição em casa?', options: ['Quase todos os dias', 'Três a quatro vezes', 'Uma a duas vezes', 'Raramente'] },
  { key: 'breakfast', title: 'Como costuma ser o teu pequeno-almoço?', options: ['Costumo tomar todos os dias', 'Depende do dia', 'Normalmente não tomo', 'Prefiro não responder'] },
];

export function QuestionnairePage() {
  const { user, loading, markQuestionnaireAnswered } = useSession();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [stage, setStage] = useState<'questions' | 'contact' | 'sent'>('questions');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [emailAccepted, setEmailAccepted] = useState(false);
  const [draft, setDraft] = useState<{ preview: string; token: string } | null>(null);
  const question = questions[step];

  function select(value: string) {
    setAnswers((current) => ({ ...current, [question.key]: value }));
  }

  async function generatePreview() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<{ preview: string; token: string }>(
        'leads/preview', jsonRequest('POST', { answers }),
      );
      setDraft(result);
      setStage('contact');
    } catch (error) {
      setError(error instanceof ApiError ? error.message : 'Não foi possível preparar a tua prévia. Tenta novamente daqui a pouco.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !draft) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<{ userId: number | null; emailAccepted: boolean }>('leads', jsonRequest('POST', {
        name: form.get('name'),
        email: form.get('email'),
        marketingConsent: form.has('marketingConsent'),
        token: draft.token,
      }));
      setAnswers({});
      setDraft(null);
      setEmailAccepted(result.emailAccepted);
      setStage('sent');
      if (result.userId !== null) markQuestionnaireAnswered(result.userId);
    } catch (error) {
      if (error instanceof ApiError && error.status === 410) {
        setDraft(null);
        setStage('questions');
      }
      setError(error instanceof ApiError ? error.message : 'Não foi possível guardar os teus dados. Tenta novamente daqui a pouco.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="questionnaire content-width">
      <Link className="questionnaire-back" to="/">← Voltar ao início</Link>
      {loading ? <p role="status">A verificar a sessão…</p> : stage !== 'sent' && user?.questionnaireAnswered ? (
        <section className="question-card"><h1>Já respondeu ao questionário</h1></section>
      ) : stage === 'questions' ? (
        <section className="question-card" aria-labelledby="question-title">
          <p className="eyebrow">Questionário de hábitos</p>
          <div className="question-progress" aria-label={`Pergunta ${step + 1} de ${questions.length}`}>
            <span style={{ width: `${((step + 1) / questions.length) * 100}%` }} />
          </div>
          <p className="question-count">Pergunta {step + 1} de {questions.length}</p>
          <h1 id="question-title">{question.title}</h1>
          <div className="answer-options">
            {question.options.map((option) => (
              <button type="button" key={option} className={answers[question.key] === option ? 'answer-option selected' : 'answer-option'}
                disabled={busy} aria-pressed={answers[question.key] === option} onClick={() => select(option)}>
                <span aria-hidden="true">{answers[question.key] === option ? '●' : '○'}</span>{option}
              </button>
            ))}
          </div>
          <div className="question-actions">
            <button type="button" className="dash-button" disabled={busy || step === 0} onClick={() => setStep((n) => n - 1)}>Anterior</button>
            <button type="button" className="action" disabled={busy || !answers[question.key]}
              onClick={() => step === questions.length - 1 ? void generatePreview() : setStep((n) => n + 1)}>
              {busy ? 'A gerar prévia…' : step === questions.length - 1 ? 'Gerar prévia' : 'Continuar'}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <p className="question-privacy">As tuas respostas são analisadas automaticamente para preparar uma reflexão educativa. Não são usadas para diagnóstico ou prescrição.</p>
        </section>
      ) : stage === 'contact' ? (
        <section className="question-card report-card">
          <div className="report-heading">
            <p className="eyebrow">A tua leitura inicial</p>
            <h1>Um ponto de partida para a tua rotina</h1>
            <p className="report-intro">A partir das tuas respostas, preparámos esta reflexão educativa.</p>
          </div>
          <blockquote className="report-preview">{draft?.preview}</blockquote>
          <div className="report-note"><span aria-hidden="true">✳</span><p>Esta prévia partilha ideias gerais e não substitui o aconselhamento individual de um nutricionista.</p></div>
          <details className="report-answers">
            <summary>Rever as minhas respostas</summary>
            <dl>
              {questions.map((item) => <div key={item.key}><dt>{item.title}</dt><dd>{answers[item.key]}</dd></div>)}
            </dl>
          </details>
          <div className="report-contact">
            <p className="eyebrow">Queres receber o relatório completo?</p>
            <h2>Deixa o teu contacto</h2>
            <p>Indica o teu email para receberes o relatório completo. Confirma que o endereço está correto antes de guardar.</p>
            <p className="question-privacy">O teu nome, email, respostas e relatório ficam disponíveis ao nutricionista na Nutribetter.</p>
            <form className="dash-editor" onSubmit={submit} aria-busy={busy}>
              <fieldset disabled={busy}>
                <label>Nome<input name="name" autoComplete="name" maxLength={150} required /></label>
                <label>Email<input name="email" type="email" autoComplete="email" maxLength={255} required /></label>
                <label className="dash-check">
                  <input name="marketingConsent" type="checkbox" />
                  Quero receber novidades da Nutribetter por email (opcional).
                </label>
              </fieldset>
              {error && <p role="alert">{error}</p>}
              <div className="dash-actions">
                <button className="dash-primary" disabled={busy}>{busy ? 'A guardar e a enviar…' : 'Guardar contacto e relatório'}</button>
                <button className="dash-button" type="button" disabled={busy} onClick={() => {
                  setError('');
                  setDraft(null);
                  setStage('questions');
                }}>Rever questionário</button>
              </div>
            </form>
          </div>
        </section>
      ) : (
        <section className="question-card question-summary">
          <p className="eyebrow">Questionário concluído</p>
          <h1>O teu relatório foi guardado.</h1>
          <p role="status">{emailAccepted
            ? 'O relatório completo foi enviado. Se não o encontrares, verifica também a pasta de spam.'
            : 'O relatório ficou guardado, mas não foi possível enviá-lo agora. Contacta-nos para o receberes.'}</p>
          <Link className="booking-subtle-link" to="/agendar">Queres conversar sobre os teus objetivos? Marca uma consulta <span aria-hidden="true">→</span></Link>
          <Link className="action" to="/">Voltar ao início</Link>
        </section>
      )}
    </main>
  );
}
