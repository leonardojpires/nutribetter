import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, jsonRequest } from '../../shared/api/shared-gateway';

interface User {
  id: number;
  name: string;
  email: string;
  role: 'CLIENT' | 'NUTRITIONIST' | 'ADMIN';
  questionnaireAnswered: boolean;
}

type SubmitSession = (action: 'login' | 'register' | 'logout', fields?: FormData) => Promise<void>;

const SessionContext = createContext<{
  user: User | null;
  loading: boolean;
  error: string;
  submitSession: SubmitSession;
  markQuestionnaireAnswered: (id: number) => void;
} | null>(null);

async function request(path: string, init?: RequestInit): Promise<User | null> {
  const data = await apiRequest<{ user: User | null } | undefined>(`auth/${path}`, init);
  return data?.user ?? null;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    request('session', { signal: controller.signal })
      .then((user) => {
        if (!controller.signal.aborted) setUser(user);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Não foi possível confirmar a tua sessão. Atualiza a página para tentar novamente.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const submitSession: SubmitSession = async (action, fields) => {
    setError('');
    const account = await request(action, fields ? jsonRequest('POST', Object.fromEntries(fields)) : { method: 'POST' });
    if (action === 'register') {
      const registeredSession = await request('session').catch(() => null);
      if (!registeredSession || registeredSession.id !== account?.id) {
        setError('A conta foi criada, mas não foi possível iniciar sessão automaticamente.');
        return;
      }
      setUser(registeredSession);
      return;
    }
    setUser(account);
  };

  function markQuestionnaireAnswered(id: number) {
    setUser((current) => current?.id === id ? { ...current, questionnaireAnswered: true } : current);
  }

  return <SessionContext.Provider value={{ user, loading, error, submitSession, markQuestionnaireAnswered }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('SessionProvider is missing');
  return session;
}
