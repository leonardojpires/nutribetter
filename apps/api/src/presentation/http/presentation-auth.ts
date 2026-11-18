import { Router } from 'express';
import jwt from 'jsonwebtoken';
import type { User, UserRepository } from '../../domain/users/domain-users.js';
import { hashPassword, verifyPassword } from '../../infrastructure/infrastructure-password.js';
import { cookieName, sessionUserId } from './presentation-session.js';

const lifetime = 60 * 60 * 24;

function profile(user: Pick<User, 'id' | 'name' | 'email' | 'role' | 'questionnaireAnswered'>) {
  const { id, name, email, role, questionnaireAnswered } = user;
  return { id, name, email, role, questionnaireAnswered };
}

export function createAuthRouter(users: UserRepository, secret: string, origin: string, secure: boolean) {
  const router = Router();
  const cookie = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/api' };

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method === 'POST' && req.get('origin') !== origin) {
      res.status(403).json({ message: 'Origem inválida.' });
      return;
    }
    next();
  });

  for (const action of ['login', 'register'] as const) {
    router.post(`/${action}`, async (req, res) => {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const password: unknown = req.body?.password;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255 ||
          typeof password !== 'string' || password.length === 0 || password.length > 128 ||
          (action === 'register' && (!name || name.length > 150 || password.length < 12))) {
        res.status(400).json({ message: 'Revê os dados introduzidos.' });
        return;
      }

      let user: ReturnType<typeof profile>;
      if (action === 'register') {
        const id = await users.createClient({ name, email, passwordHash: await hashPassword(password) });
        if (id === null) {
          res.status(409).json({ message: 'Já existe uma conta para este email.' });
          return;
        }
        user = { id, name, email, role: 'CLIENT', questionnaireAnswered: false };
      } else {
        const found = await users.findByEmail(email);
        if (!await verifyPassword(password, found?.passwordHash ?? null) || !found) {
          res.status(401).json({ message: 'Email ou palavra-passe inválidos.' });
          return;
        }
        user = profile(found);
      }
      const token = jwt.sign({}, secret, { algorithm: 'HS256', subject: String(user.id), expiresIn: lifetime });
      res.cookie(cookieName, token, { ...cookie, maxAge: lifetime * 1000 });
      res.status(action === 'register' ? 201 : 200).json({ user });
    });
  }

  router.get('/session', async (req, res) => {
    const id = sessionUserId(req.get('cookie'), secret);
    const user = id === null ? null : await users.findById(id);
    if (!user && req.get('cookie')) res.clearCookie(cookieName, cookie);
    res.json({ user: user ? profile(user) : null });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(cookieName, cookie).status(204).end();
  });
  return router;
}
