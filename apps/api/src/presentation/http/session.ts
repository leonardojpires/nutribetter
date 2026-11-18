import jwt from 'jsonwebtoken';

export const cookieName = 'nutricao_session';

export function sessionUserId(cookie: string | undefined, secret: string): number | null {
  const token = cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  if (!token) return null;
  try {
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
    const id = typeof claims === 'string' ? 0 : Number(claims.sub);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}
