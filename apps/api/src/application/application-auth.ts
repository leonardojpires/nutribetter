import type { UserRepository } from '../domain/users/domain-users.js';

export function createAuthService(
  users: UserRepository,
  hashPassword: (password: string) => Promise<string>,
  verifyPassword: (password: string, hash: string | null) => Promise<boolean>,
) {
  return {
    // Store only the derived password hash with the new account.
    async register(name: string, email: string, password: string) {
      const id = await users.createClient({ name, email, passwordHash: await hashPassword(password) });
      return id === null ? null : { id, name, email, role: 'CLIENT' as const, questionnaireAnswered: false };
    },

    // Run verification even when no account matches the email.
    async login(email: string, password: string) {
      const user = await users.findByEmail(email);
      const verified = await verifyPassword(password, user?.passwordHash ?? null);
      return verified ? user : null;
    },

    // Resolve an account only when the HTTP session supplied an identity.
    session(userId: number | null) {
      return userId === null ? null : users.findById(userId);
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
