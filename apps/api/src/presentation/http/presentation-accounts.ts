import { isTrustedOrigin, type TrustedOrigins } from './presentation-cors.js';
import type { RequestHandler } from 'express';
import type { AccountService, AccountSummary, ManagedRole } from '../../application/application-accounts.js';
import type { UserRepository } from '../../domain/users/domain-users.js';
import { HttpSession } from './presentation-session.js';

function identifier(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return id <= 4294967295 ? id : null;
}

function accountDetails({ id, name, email, createdAt }: AccountSummary) {
  return { id, name, email, createdAt };
}

export class AccountController {
  constructor(
    private readonly accounts: AccountService,
    private readonly users: UserRepository,
    private readonly secret: string,
    private readonly origin: TrustedOrigins,
  ) {}

  readonly authorize: RequestHandler = async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.method !== 'HEAD' && !isTrustedOrigin(req.get('origin'), this.origin)) {
      res.status(403).json({ message: 'Origem inválida.' });
      return;
    }

    const userId = HttpSession.userId(req.get('cookie'), this.secret);
    const user = userId === null ? null : await this.users.findById(userId);
    if (user?.role !== 'ADMIN') {
      res.status(user ? 403 : 401).json({ message: 'Área reservada à administração.' });
      return;
    }
    next();
  };

  list(role: ManagedRole): RequestHandler {
    return async (req, res) => {
      const after = req.query.after === undefined ? 0 : identifier(req.query.after);
      if (after === null) {
        res.status(400).json({ message: 'Página inválida.' });
        return;
      }
      const items = await this.accounts.list(role, after);
      res.json({ items: items.map(accountDetails), nextAfter: items.length === 100 ? items[99].id : null });
    };
  }

  find(role: ManagedRole): RequestHandler {
    return async (req, res) => {
      const id = identifier(req.params.id);
      const account = id ? await this.accounts.find(role, id) : null;
      if (!account) {
        res.status(404).json({ message: 'Conta não encontrada.' });
        return;
      }
      res.json({ item: accountDetails(account) });
    };
  }

  remove(role: ManagedRole): RequestHandler {
    return async (req, res) => {
      const id = identifier(req.params.id);
      if (!id || !await this.accounts.remove(role, id)) {
        res.status(404).json({ message: 'Conta não encontrada.' });
        return;
      }
      res.status(204).end();
    };
  }

  readonly createNutritionist: RequestHandler = async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    if (!name || name.length > 150 || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof password !== 'string' || password.length < 12 || password.length > 128) {
      res.status(400).json({ message: 'Revê os dados da conta.' });
      return;
    }

    if (!await this.accounts.createNutritionist(name, email, password)) {
      res.status(409).json({ message: 'Já existe uma conta com este email.' });
      return;
    }
    res.status(201).json({ created: true });
  };
}
