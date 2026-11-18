import { isTrustedOrigin, type TrustedOrigins } from './presentation-cors.js';
import { Router, type Response } from 'express';
import jwt from 'jsonwebtoken';
import type { User } from '../../domain/users/domain-users.js';
import type { AuthService } from '../../application/application-auth.js';
import { cookieName, HttpSession } from './presentation-session.js';

const lifetime = 60 * 60 * 24;

// Normalize the shared login and registration fields.
function credentials(body: { email?: unknown; password?: unknown } | undefined) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body?.password;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255 ||
      typeof password !== 'string' || password.length === 0 || password.length > 128) {
    return null;
  }

  return { email, password };
}

// Expose only the fields needed by the client.
function profile(user: Pick<User, 'id' | 'name' | 'email' | 'role' | 'questionnaireAnswered'>) {
  const { id, name, email, role, questionnaireAnswered } = user;
  return { id, name, email, role, questionnaireAnswered };
}

export class AuthController {
  readonly router = Router();

  constructor(auth: AuthService, secret: string, origin: TrustedOrigins, secure: boolean, crossSiteCookies = false) {
    const router = this.router;
    const cookie = {
      httpOnly: true,
      secure: secure || crossSiteCookies,
      sameSite: crossSiteCookies ? 'none' as const : 'lax' as const,
      path: '/api',
    };

    // Disable caching and require a trusted origin for writes.
    router.use((req, res, next) => {
      res.set('Cache-Control', 'no-store');
      if (req.method === 'POST' && !isTrustedOrigin(req.get('origin'), origin)) {
        res.status(403).json({ message: 'Origem inválida.' });
        return;
      }
      next();
    });

    // Use the same cookie settings for registration and login.
    function startSession(res: Response, userId: number) {
      const token = jwt.sign({}, secret, { algorithm: 'HS256', subject: String(userId), expiresIn: lifetime });
      res.cookie(cookieName, token, { ...cookie, maxAge: lifetime * 1000 });
    }

    // Create the account and immediately issue its session cookie.
    router.post('/register', async (req, res) => {
      const registrationCredentials = credentials(req.body);
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

      if (!registrationCredentials || !name || name.length > 150 || registrationCredentials.password.length < 12) {
        res.status(400).json({ message: 'Revê os dados introduzidos.' });
        return;
      }

      const { email, password } = registrationCredentials;
      const user = await auth.register(name, email, password);
      if (!user) {
        res.status(409).json({ message: 'Já existe uma conta para este email.' });
        return;
      }

      startSession(res, user.id);
      res.status(201).json({ user: profile(user) });
    });

    // Verify the password before issuing a session cookie.
    router.post('/login', async (req, res) => {
      const loginDetails = credentials(req.body);
      if (!loginDetails) {
        res.status(400).json({ message: 'Revê os dados introduzidos.' });
        return;
      }

      const user = await auth.login(loginDetails.email, loginDetails.password);
      if (!user) {
        res.status(401).json({ message: 'Email ou palavra-passe inválidos.' });
        return;
      }

      startSession(res, user.id);
      res.json({ user: profile(user) });
    });

    // Restore the session from the cookie and discard stale cookies.
    router.get('/session', async (req, res) => {
      const id = HttpSession.userId(req.get('cookie'), secret);
      const user = await auth.session(id);
      if (!user && req.get('cookie')) res.clearCookie(cookieName, cookie);
      res.json({ user: user ? profile(user) : null });
    });

    // Clear the cookie with the same scope used to set it.
    router.post('/logout', (_req, res) => {
      res.clearCookie(cookieName, cookie).status(204).end();
    });
  }
}
