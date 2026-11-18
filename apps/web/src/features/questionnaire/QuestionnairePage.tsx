import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError, apiRequest, jsonRequest } from '../../shared/api/gateway';
import { useSession } from '../auth/SessionContext';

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
  const question = questions[step];

  function select(value: string) {
    setAnswers((current) => ({ ...current, [question.key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { userId } = await apiRequest<{ userId: number | null }>('leads', jsonRequest('POST', {
        name: form.get('name'),
        email: form.get('email'),
        marketingConsent: form.has('marketingConsent'),
        answers,
      }));
      setAnswers({});
      setStage('sent');
      if (userId !== null) markQuestionnaireAnswered(userId);
    } catch (error) {
      setError(error instanceof ApiError ? error.message : 'Não foi possível enviar. Tenta novamente.');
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
                aria-pressed={answers[question.key] === option} onClick={() => select(option)}>
                <span aria-hidden="true">{answers[question.key] === option ? '●' : '○'}</span>{option}
              </button>
            ))}
          </div>
          <div className="question-actions">
            <button type="button" className="dash-button" disabled={step === 0} onClick={() => setStep((n) => n - 1)}>Anterior</button>
            <button type="button" className="action" disabled={!answers[question.key]}
              onClick={() => step === questions.length - 1 ? setStage('contact') : setStep((n) => n + 1)}>
              {step === questions.length - 1 ? 'Continuar para o contacto' : 'Continuar'}
            </button>
          </div>
          <p className="question-privacy">As respostas só são enviadas quando confirmares no passo seguinte.</p>
        </section>
      ) : stage === 'contact' ? (
        <section className="question-card">
          <h1>Os teus dados de contacto</h1>
          <p>Vamos guardar o teu nome, email e respostas para o nutricionista poder consultar o questionário.</p>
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
              <button className="dash-primary" disabled={busy}>{busy ? 'A enviar…' : 'Enviar questionário'}</button>
              <button className="dash-button" type="button" disabled={busy} onClick={() => {
                setError('');
                setStage('questions');
              }}>Rever respostas</button>
            </div>
          </form>
        </section>
      ) : (
        <section className="question-card question-summary">
          <p className="eyebrow">Questionário concluído</p>
          <h1>Recebemos as tuas respostas.</h1>
          <Link className="action" to="/">Voltar ao início</Link>
        </section>
      )}
    </main>
  );
}
