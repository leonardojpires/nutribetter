import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppRouter } from './app/app-AppRouter';
import { SessionProvider } from './features/auth/feature-SessionContext';
import './style-styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found');

createRoot(root).render(
  <StrictMode>
    <SessionProvider><AppRouter /></SessionProvider>
  </StrictMode>,
);
