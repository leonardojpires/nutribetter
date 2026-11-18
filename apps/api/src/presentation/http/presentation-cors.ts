import type { RequestHandler } from 'express';

export type TrustedOrigins = string | readonly string[];

export function isTrustedOrigin(origin: string | undefined, allowed: TrustedOrigins): origin is string {
  return origin !== undefined && (typeof allowed === 'string' ? origin === allowed : allowed.includes(origin));
}

export function allowFrontendCors(allowed: TrustedOrigins): RequestHandler {
  const methods = ['GET', 'HEAD', 'POST', 'PUT', 'DELETE'];

  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('origin');
    const requestedMethod = req.get('access-control-request-method');
    if (req.method === 'OPTIONS' && requestedMethod) {
      res.vary('Access-Control-Request-Method');
      res.vary('Access-Control-Request-Headers');
      const requestedHeaders = req.get('access-control-request-headers')?.toLowerCase().split(',') ?? [];
      if (!isTrustedOrigin(origin, allowed) || !methods.includes(requestedMethod) ||
          requestedHeaders.some((header) => header.trim() !== 'content-type')) {
        res.status(403).end();
        return;
      }
      res.set('Access-Control-Allow-Methods', methods.join(', '));
      res.set('Access-Control-Allow-Headers', 'Content-Type');
    }

    if (isTrustedOrigin(origin, allowed)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Access-Control-Allow-Credentials', 'true');
    }

    if (req.method === 'OPTIONS' && requestedMethod) {
      res.status(204).end();
      return;
    }
    next();
  };
}
