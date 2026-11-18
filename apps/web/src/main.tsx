import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppRouter } from './app/AppRouter';
import { SessionProvider } from './features/auth/SessionContext';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found');

createRoot(root).render(
  <StrictMode>
    <SessionProvider><AppRouter /></SessionProvider>
  </StrictMode>,
);
