type UserRole = 'CLIENT' | 'NUTRITIONIST' | 'ADMIN';

export interface UserData {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string | null;
  readonly role: UserRole;
  readonly questionnaireAnswered: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class User {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string | null;
  readonly role: UserRole;
  readonly questionnaireAnswered: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(data: UserData) {
    // A persisted user must have an identity and a supported role.
    if (!Number.isSafeInteger(data.id) || data.id < 1) throw new Error('Invalid user ID');
    if (data.role !== 'CLIENT' && data.role !== 'NUTRITIONIST' && data.role !== 'ADMIN') throw new Error('Invalid user role');

    this.id = data.id;
    this.name = data.name.trim();
    this.email = data.email.trim().toLowerCase();
    this.passwordHash = data.passwordHash;
    this.role = data.role;
    this.questionnaireAnswered = data.questionnaireAnswered;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }

  isNutritionist(): boolean {
    return this.role === 'NUTRITIONIST';
  }
}

export interface UserRepository {
  findById(id: number): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  createClient(input: { name: string; email: string; passwordHash: string }): Promise<number | null>;
}
