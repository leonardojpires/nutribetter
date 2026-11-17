import { BrowserRouter, Route, Routes } from 'react-router';

function HomePage() {
  return (
    <main className="page-shell">
      <p className="eyebrow">Nutrição com acompanhamento</p>
      <h1>Um espaço para cuidar dos teus objetivos.</h1>
      <p className="intro">
        A plataforma de acompanhamento nutricional está a ser preparada.
      </p>
    </main>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
  );
}
