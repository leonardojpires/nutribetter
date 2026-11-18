import { isTrustedOrigin, type TrustedOrigins } from './presentation-cors.js';
import type { RequestHandler } from 'express';
import type { ClientRepository } from '../../application/application-client.js';
import type { UserRepository } from '../../domain/users/domain-users.js';
import { HttpSession } from './presentation-session.js';

export class ClientController {
  constructor(
    private readonly clients: ClientRepository,
    private readonly users: UserRepository,
    private readonly secret: string,
    private readonly origin: TrustedOrigins,
  ) {}

  // Resolve ownership from the session and require a trusted origin for writes.
  readonly authorize: RequestHandler = async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method === 'POST' && !isTrustedOrigin(req.get('origin'), this.origin)) {
      res.status(403).json({ message: 'Não foi possível concluir esta ação.' });
      return;
    }

    const userId = HttpSession.userId(req.get('cookie'), this.secret);
    const user = userId === null ? null : await this.users.findById(userId);
    if (!user || user.role !== 'CLIENT') {
      res.status(user ? 403 : 401).json({ message: 'Inicia sessão numa conta de cliente.' });
      return;
    }

    res.locals.clientId = user.id;
    next();
  };

  // Return the data used by the client dashboard.
  readonly overview: RequestHandler = async (_req, res) => {
    res.json(await this.clients.overview(res.locals.clientId));
  };

  // Treat missing, ineligible and unowned bookings the same way.
  readonly cancel: RequestHandler = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0 || id > 4294967295) {
      res.status(400).json({ message: 'Pedido inválido.' });
      return;
    }

    if (!await this.clients.cancel(res.locals.clientId, id)) {
      res.status(409).json({ message: 'Já não é possível cancelar esta consulta.' });
      return;
    }

    res.status(204).end();
  };
}
