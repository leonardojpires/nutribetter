import { ClientPage } from '../features/client/feature-ClientPage';
import { AccountsDashboard } from '../features/admin/feature-AccountsDashboard';
import { BrowserRouter, Route, Routes } from 'react-router';
import { AuthPage } from '../features/auth/feature-AuthPage';
import { HomePage } from '../features/home/feature-HomePage';
import { SiteLayout } from '../shared/layout/shared-SiteLayout';
import { Dashboard } from '../features/admin/feature-Dashboard';
import { QuestionnairePage } from '../features/questionnaire/feature-QuestionnairePage';
import { BookingPage } from '../features/appointments/feature-BookingPage';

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
