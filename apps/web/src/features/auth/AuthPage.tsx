import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';

interface Session {
  user: { name: string } | null;
}

async function request(path: string, init?: RequestInit): Promise<Session> {
  const response = await fetch(`/api/auth/${path}`, { ...init, credentials: 'same-origin' });
  if (response.status === 204) return { user: null };
  const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? 'Não foi possível concluir o pedido.');
  return data as Session;
}

export function AuthPage() {
  const [user, setUser] = useState<Session['user']>(null);
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    request('session', { signal: controller.signal })
      .then(({ user }) => setUser(user))
      .catch(() => {
        if (!controller.signal.aborted) setError('Não foi possível verificar a sessão.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, []);

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const body = event ? JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) : undefined;
    setBusy(true);
    setError('');
    try {
      const session = await request(event ? (register ? 'register' : 'login') : 'logout', {
        method: 'POST',
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body,
      });
      setUser(session.user);
    } catch (error) {
      setError(error instanceof Error && !(error instanceof SyntaxError || error instanceof TypeError)
        ? error.message : 'Não foi possível concluir o pedido. Tenta novamente.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-shell auth-shell">
      <Link className="wordmark" to="/">Nutribetter<span aria-hidden="true">.</span></Link>
      <section className="auth-card" aria-busy={busy}>
        <h1>{user ? `Olá, ${user.name}` : register ? 'Criar conta' : 'Entrar'}</h1>
        {!user && <p className="auth-intro">{register ? 'Usa o teu email para criares uma conta.' : 'Acede à tua conta com o teu email e a tua palavra-passe.'}</p>}
        {error && <p role="alert">{error}</p>}
        {user ? (
          <button className="action" disabled={busy} onClick={() => void submit()}>Terminar sessão</button>
        ) : (
          <form key={String(register)} onSubmit={submit}>
            {register && <label>Nome<input name="name" autoComplete="name" maxLength={150} required /></label>}
            <label>Email<input name="email" type="email" autoComplete="email" maxLength={255} required /></label>
            <label>Palavra-passe
              <input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 12 : undefined} maxLength={128} required />
            </label>
            {register && <small>Usa pelo menos 12 caracteres.</small>}
            <button className="action" disabled={busy}>{busy ? 'Aguarda…' : register ? 'Criar conta' : 'Entrar'}</button>
            <button type="button" className="text-action" disabled={busy} onClick={() => {
              setRegister(!register);
              setError('');
            }}>{register ? 'Já tenho conta' : 'Quero criar conta'}</button>
          </form>
        )}
      </section>
    </main>
  );
}
