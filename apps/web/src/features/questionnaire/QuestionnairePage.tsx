import { useState } from 'react';
import { Link } from 'react-router';

const questions = [
  { key: 'goal', title: 'O que gostarias de melhorar?', options: ['Ter mais energia ao longo do dia', 'Organizar melhor as refeições', 'Sentir-me mais à vontade com as minhas escolhas', 'Criar hábitos mais consistentes'] },
  { key: 'routine', title: 'Qual é o maior desafio na tua rotina?', options: ['Encontrar tempo para cozinhar', 'Saber o que escolher quando como fora', 'Planear as refeições da semana', 'Manter uma rotina nos dias mais ocupados'] },
  { key: 'meals', title: 'Quantas vezes por semana preparas uma refeição em casa?', options: ['Quase todos os dias', 'Três a quatro vezes', 'Uma a duas vezes', 'Raramente'] },
  { key: 'breakfast', title: 'Como costuma ser o teu pequeno-almoço?', options: ['Costumo tomar todos os dias', 'Depende do dia', 'Normalmente não tomo', 'Prefiro não responder'] },
];

export function QuestionnairePage() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [finished, setFinished] = useState(false);
  const question = questions[step];

  function select(value: string) {
    setAnswers((current) => ({ ...current, [question.key]: value }));
  }

  return (
    <main className="questionnaire content-width">
      <Link className="questionnaire-back" to="/">← Voltar ao início</Link>
      {!finished ? (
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
              onClick={() => step === questions.length - 1 ? setFinished(true) : setStep((n) => n + 1)}>
              {step === questions.length - 1 ? 'Ver resumo' : 'Continuar'}
            </button>
          </div>
          <p className="question-privacy">As respostas ficam apenas nesta página e não são enviadas nem guardadas.</p>
        </section>
      ) : (
        <section className="question-card question-summary">
          <p className="eyebrow">Questionário concluído</p>
          <h1>Um bom começo é perceber o que já fazes.</h1>
          <p>Respondeste a {Object.keys(answers).length} perguntas sobre os teus hábitos e objetivos. Estas respostas ainda não foram enviadas nem guardadas.</p>
          <p>Uma consulta com um nutricionista pode ajudar-te a explorar os próximos passos de forma adequada à tua situação.</p>
          <Link className="action" to="/autenticacao">Explorar acompanhamento nutricional</Link>
          <button className="text-action" type="button" onClick={() => { setFinished(false); setStep(0); }}>Rever respostas</button>
        </section>
      )}
    </main>
  );
}
