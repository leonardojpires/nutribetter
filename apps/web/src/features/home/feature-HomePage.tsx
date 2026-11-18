import { Link } from 'react-router';
import { useSession } from '../auth/feature-SessionContext';

export function HomePage() {
  const { user, loading } = useSession();
  const answered = user?.questionnaireAnswered;

  return <>
    <main id="conteudo-principal" className="home" tabIndex={-1}>
      <section className="home-hero" aria-labelledby="home-title">
        <div className="content-width home-hero-inner">
          <p className="home-kicker">Um primeiro passo, ao teu ritmo</p>
          <h1 id="home-title">O que te ajudaria a comer <em>melhor no dia a dia?</em></h1>
          <p>Conta-nos como são as tuas refeições e o que gostarias de mudar. No fim, vês um resumo com sugestões que podes experimentar na tua rotina.</p>
          {!loading && (answered
            ? <p className="home-answered">Já respondeu ao questionário</p>
            : <Link className="action home-primary" to="/questionario">Começar o questionário <span aria-hidden="true">→</span></Link>)}
          <a className="home-text-link" href="#como-funciona">Como funciona</a>
          <p className="home-hero-note">Questionário gratuito · Cerca de 3 minutos</p>
        </div>
      </section>

      <section className="content-width home-section" id="como-funciona" aria-labelledby="steps-title">
        <h2 id="steps-title">Do questionário ao relatório</h2>
        <ol className="home-steps">
          <li><h3>Responde a quatro perguntas</h3><p>Sobre o teu objetivo, o pequeno-almoço, as refeições em casa e o que mais te dificulta a rotina.</p></li>
          <li><h3>Lê o teu resumo</h3><p>Vê na hora uma prévia com sugestões gerais a partir das tuas respostas.</p></li>
          <li><h3>Recebe o relatório completo</h3><p>Se quiseres guardar as sugestões e ler o resto, deixa o teu nome e e-mail.</p></li>
        </ol>
      </section>

      <section className="home-consultation" aria-labelledby="consultation-title">
        <div className="content-width home-consultation-inner">
          <h2 id="consultation-title">Preferes falar com um nutricionista?</h2>
          <div>
            <p>Escolhe um profissional e vê os horários disponíveis. A marcação fica pendente até o nutricionista a confirmar.</p>
            <Link className="action" to="/agendar">Ver horários de consulta <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </section>

      <section className="content-width home-section home-faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Perguntas frequentes</h2>
        <div>
          <details><summary>Preciso de criar conta?</summary><p>Não. Podes responder ao questionário e ver o resumo sem criar conta. O e-mail só é necessário se quiseres receber o relatório completo.</p></details>
          <details><summary>Como é feito o relatório?</summary><p>O relatório é gerado com inteligência artificial a partir das tuas respostas. Tem sugestões educativas e não inclui diagnósticos nem planos alimentares.</p></details>
          <details><summary>Tenho de responder para marcar consulta?</summary><p>Não. Podes escolher um nutricionista e pedir uma marcação diretamente na página de agendamento.</p></details>
        </div>
      </section>
    </main>
    <footer className="site-footer content-width home-footer">
      <Link className="wordmark" to="/">Nutribetter<span aria-hidden="true">.</span></Link>
      <Link className="home-text-link" to="/agendar">Agendamento</Link>
    </footer>
  </>;
}
