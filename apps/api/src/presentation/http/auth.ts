import { Router } from 'express';
import jwt from 'jsonwebtoken';
import type { User, UserRepository } from '../../domain/users/users.js';
import { hashPassword, verifyPassword } from '../../infrastructure/password.js';

const cookieName = 'nutricao_session';
const lifetime = 60 * 60 * 24;

function profile(user: Pick<User, 'id' | 'name' | 'email' | 'role'>) {
  const { id, name, email, role } = user;
  return { id, name, email, role };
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
        user = { id, name, email, role: 'CLIENT' };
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
    const token = req.get('cookie')?.split(';').map((part) => part.trim())
      .find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    let id = 0;
    if (token) {
      try {
        const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
        if (typeof claims !== 'string') id = Number(claims.sub);
      } catch {
        res.clearCookie(cookieName, cookie);
      }
    }
    const user = Number.isSafeInteger(id) && id > 0 ? await users.findById(id) : null;
    res.json({ user: user ? profile(user) : null });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(cookieName, cookie).status(204).end();
  });
  return router;
}
