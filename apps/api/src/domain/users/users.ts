export type UserRole = 'CLIENT' | 'NUTRITIONIST';

export interface User {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string | null;
  readonly role: UserRole;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface UserRepository {
  findById(id: number): Promise<User | null>;
}
