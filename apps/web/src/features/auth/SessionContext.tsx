import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface User {
  id: number;
  name: string;
  email: string;
  role: 'CLIENT' | 'NUTRITIONIST';
}

type SubmitSession = (action: 'login' | 'register' | 'logout', fields?: FormData) => Promise<void>;

const SessionContext = createContext<{
  user: User | null;
  loading: boolean;
  error: string;
  submitSession: SubmitSession;
} | null>(null);

async function request(path: string, init?: RequestInit): Promise<User | null> {
  const response = await fetch(`/api/auth/${path}`, { ...init, credentials: 'same-origin' });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? 'Não foi possível concluir o pedido.');
  return data.user;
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
        if (!controller.signal.aborted) setError('Não foi possível verificar a sessão.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const submitSession: SubmitSession = async (action, fields) => {
    setError('');
    setUser(await request(action, {
      method: 'POST',
      headers: fields ? { 'Content-Type': 'application/json' } : undefined,
      body: fields ? JSON.stringify(Object.fromEntries(fields)) : undefined,
    }));
  };

  return <SessionContext.Provider value={{ user, loading, error, submitSession }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('SessionProvider is missing');
  return session;
}
