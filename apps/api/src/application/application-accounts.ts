export type ManagedRole = 'CLIENT' | 'NUTRITIONIST';

export interface AccountSummary {
  id: number;
  name: string;
  email: string;
  createdAt: Date;
}

export interface AccountRepository {
  list(role: ManagedRole, after: number): Promise<AccountSummary[]>;
  find(role: ManagedRole, id: number): Promise<AccountSummary | null>;
  remove(role: ManagedRole, id: number): Promise<boolean>;
  createNutritionist(input: { name: string; email: string; passwordHash: string }): Promise<boolean>;
}

export function createAccountService(accounts: AccountRepository, hashPassword: (password: string) => Promise<string>) {
  return {
    list: (role: ManagedRole, after: number) => accounts.list(role, after),
    find: (role: ManagedRole, id: number) => accounts.find(role, id),
    remove: (role: ManagedRole, id: number) => accounts.remove(role, id),
    async createNutritionist(name: string, email: string, password: string) {
      return accounts.createNutritionist({ name, email, passwordHash: await hashPassword(password) });
    },
  };
}

export type AccountService = ReturnType<typeof createAccountService>;
