import { ClientPage } from '../features/client/feature-ClientPage';
import { AccountsDashboard } from '../features/admin/feature-AccountsDashboard';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { AuthPage } from '../features/auth/feature-AuthPage';
import { useSession } from '../features/auth/feature-SessionContext';
import { SiteLayout } from '../shared/layout/shared-SiteLayout';
import { Dashboard } from '../features/admin/feature-Dashboard';
import { QuestionnairePage } from '../features/questionnaire/feature-QuestionnairePage';
import { BookingPage } from '../features/appointments/feature-BookingPage';

function HomePage() {
  const { user, loading } = useSession();
  return (
    <>
      <main>
        <section className="hero content-width">
          <div className="hero-copy">
            <p className="eyebrow">Um primeiro passo, ao teu ritmo</p>
            <h1>O que te ajudaria a comer <em>melhor no dia a dia?</em></h1>
            <p className="intro">Responde a algumas perguntas rápidas sobre os teus hábitos e objetivos e vê uma prévia do teu relatório educativo.</p>
            {user?.questionnaireAnswered ? <p className="hero-note">Já respondeu ao questionário</p> : !loading && (
              <Link className="action" to="/questionario">Começar o questionário <span aria-hidden="true">→</span></Link>
            )}
            <p className="hero-note">Gratuito · Demora cerca de 3 minutos</p>
          </div>
        </section>
        <section className="process content-width" id="como-funciona" aria-labelledby="process-title">
          <h2 id="process-title">Pequenas mudanças começam por perceber a tua rotina</h2>
          <div className="process-list">
            <article><h3>«Chego tarde e nunca sei o que fazer para jantar.»</h3><p>O questionário ajuda-te a reparar onde a tua semana se torna mais difícil e por onde poderias começar.</p></article>
            <article><h3>«Almoço fora quase todos os dias.»</h3><p>As tuas respostas dão contexto aos teus hábitos e ao que gostarias de mudar, sem fórmulas iguais para toda a gente.</p></article>
            <article><h3>«Ao fim de semana, a minha rotina muda toda.»</h3><p>Identifica as situações em que te custa manter uma rotina e partilha-as com o nutricionista.</p></article>
          </div>
        </section>
        {!loading && !user?.questionnaireAnswered && <section className="account-band">
          <div className="content-width account-content">
            <div><h2>Queres começar?</h2><p>Leva poucos minutos e não precisas de criar uma conta.</p></div>
            <Link className="action" to="/questionario">Responder ao questionário</Link>
          </div>
        </section>}
      </main>
      <footer className="site-footer content-width">
        <Link className="wordmark" to="/">Nutribetter<span aria-hidden="true">.</span></Link>
      </footer>
    </>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/autenticacao" element={<AuthPage />} />
          <Route path="/questionario" element={<QuestionnairePage />} />
          <Route path="/agendar" element={<BookingPage />} />
          <Route path="/area-do-cliente" element={<ClientPage />} />
          <Route path="/administracao/:section?" element={<AccountsDashboard />} />
          <Route path="/area-do-nutricionista/:section?" element={<Dashboard />} />
          <Route path="/area-do-nutricionista/avaliacoes/:assessmentId" element={<Dashboard />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
