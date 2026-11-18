import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { AuthPage } from '../features/auth/AuthPage';
import { useSession } from '../features/auth/SessionContext';
import { SiteLayout } from '../shared/layout/SiteLayout';
import { Dashboard } from '../features/admin/Dashboard';

function HomePage() {
  const { user, loading } = useSession();
  return (
    <>
      <main>
        <section className="hero content-width">
          <div className="hero-copy">
            <p className="eyebrow">Acompanhamento nutricional</p>
            <h1>Comer melhor na semana <em>que realmente tens.</em></h1>
            <p className="intro">Entre o trabalho, as compras e o que já tens no frigorífico, nem sempre é fácil decidir o que comer. Em consulta, partimos da tua rotina para encontrar mudanças que consigas pôr em prática.</p>
            <a className="action" href="#como-funciona">Ver o que trabalhamos em consulta</a>
          </div>
        </section>
        <section className="process content-width" id="como-funciona" aria-labelledby="process-title">
          <h2 id="process-title">O que queres simplificar à mesa?</h2>
          <div className="process-list">
            <article><h3>«Chego tarde e nunca sei o que fazer para jantar.»</h3><p>Podemos pensar em dois ou três jantares rápidos a partir dos ingredientes que já costumas comprar.</p></article>
            <article><h3>«Almoço fora quase todos os dias.»</h3><p>Podemos olhar para as ementas dos sítios onde almoças e conversar sobre as opções que te deixam satisfeito.</p></article>
            <article><h3>«Ao fim de semana, a minha rotina muda toda.»</h3><p>Na consulta seguinte, revemos o que funcionou durante a semana e adaptamos o plano aos dias com outros horários.</p></article>
          </div>
        </section>
        <section className="account-band">
          <div className="content-width account-content">
            <div><h2>A tua conta</h2>{!user && !loading && <p>Cria uma conta ou entra com o teu email.</p>}</div>
            <Link className="action" to="/autenticacao">Aceder à conta</Link>
          </div>
        </section>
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
          <Route path="/dashboard/:resource?" element={<Dashboard />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
