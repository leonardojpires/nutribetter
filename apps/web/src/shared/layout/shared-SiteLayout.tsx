import { useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router';
import { useSession } from '../../features/auth/feature-SessionContext';

export function SiteLayout() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previousPathname = useRef(pathname);
  const { user, loading, submitSession } = useSession();
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    const changedPage = previousPathname.current !== pathname;
    previousPathname.current = pathname;
    if (changedPage && navigationType !== 'POP' && !hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, navigationType]);

  async function logout() {
    setSigningOut(true);
    setError('');
    try {
      await submitSession('logout');
    } catch {
      setError('Não foi possível terminar a sessão. Tenta novamente.');
    } finally {
      setSigningOut(false);
    }
  }

  function closeMenu() {
    if (menu.current) menu.current.open = false;
    setError('');
  }

  return (
    <>
      {pathname === '/' && <a className="skip-link" href="#conteudo-principal">Saltar para o conteúdo</a>}
      <header className="site-header">
        <div className="site-header-inner content-width">
        <Link className="wordmark" to="/">Nutribetter<span aria-hidden="true">.</span></Link>
        <nav className="site-nav" aria-label="Navegação principal">
          <NavLink to="/" end>Início</NavLink>
          {!loading && !user?.questionnaireAnswered && <NavLink to="/questionario">Questionário</NavLink>}
            <NavLink to="/agendar">Agendamento</NavLink>
        </nav>
        <div className="site-account">
          {user ? (
            <details className="account-menu" ref={menu} onKeyDown={(event) => {
              if (event.key === 'Escape') {
                closeMenu();
                trigger.current?.focus();
              }
            }}>
              <summary className="account-link" ref={trigger}>{user.name}</summary>
              <div className="account-menu-panel">
                <NavLink to={user.role === 'CLIENT' ? '/area-do-cliente' : '/autenticacao'} onClick={closeMenu}>A minha conta</NavLink>
                {user.role === 'NUTRITIONIST' && <NavLink to="/area-do-nutricionista" onClick={closeMenu}>Área do nutricionista</NavLink>}
                {user.role === 'ADMIN' && <NavLink to="/administracao" onClick={closeMenu}>Administração</NavLink>}
                <button type="button" disabled={signingOut} onClick={() => void logout()}>
                  {signingOut ? 'A terminar sessão…' : 'Terminar sessão'}
                </button>
                {error && <p role="alert">{error}</p>}
              </div>
            </details>
          ) : (
            <NavLink className="account-link" to="/autenticacao">{loading ? 'A minha conta' : 'Entrar'}</NavLink>
          )}
        </div>
        </div>
      </header>
      <Outlet />
    </>
  );
}
