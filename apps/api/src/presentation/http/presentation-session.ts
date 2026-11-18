import jwt from 'jsonwebtoken';

export const cookieName = 'nutricao_session';

export class HttpSession {
  static userId(cookie: string | undefined, secret: string): number | null {
    // Match the full cookie name before reading its value.
    const prefix = `${cookieName}=`;
    const cookies = cookie?.split(';') ?? [];
    const sessionCookie = cookies.find((part) => part.trimStart().startsWith(prefix));
    if (!sessionCookie) return null;

    const token = sessionCookie.trim().slice(prefix.length);

    // Only a verified token with a valid user ID can start a session.
    try {
      const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
      if (typeof claims === 'string') return null;

      const userId = Number(claims.sub);
      return Number.isSafeInteger(userId) && userId > 0 ? userId : null;
    } catch {
      return null;
    }
  }
}
