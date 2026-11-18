import { useState, type FormEvent } from 'react';
import { useSession } from './SessionContext';

export function AuthPage() {
  const { user, loading, error: sessionError, submitSession } = useSession();
  const [register, setRegister] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const busy = loading || submitting;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setSubmitting(true);
    setError('');
    try {
      await submitSession(register ? 'register' : 'login', fields);
    } catch (error) {
      setError(error instanceof Error && !(error instanceof SyntaxError || error instanceof TypeError)
        ? error.message : 'Não foi possível concluir o pedido. Tenta novamente.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-shell auth-shell">
      <section className="auth-card" aria-busy={busy}>
        <h1>{loading ? 'A tua conta' : user ? `Olá, ${user.name}` : register ? 'Criar conta' : 'Entrar'}</h1>
        {!loading && !user && <p className="auth-intro">{register ? 'Usa o teu email para criares uma conta.' : 'Acede à tua conta com o teu email e a tua palavra-passe.'}</p>}
        {(error || sessionError) && <p role="alert">{error || sessionError}</p>}
        {loading ? <p>A verificar a sessão…</p> : user ? (
          <p className="auth-intro">Sessão iniciada com {user.email}.</p>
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
