import { Injectable, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as argon2 from 'argon2';

export const ROLES = ['STUDENT', 'ORGANIZER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  roles: Role[];
  refreshHash: string | null;
}

export type SafeUser = Pick<User, 'id' | 'email' | 'roles'>;

export const toSafeUser = (u: User): SafeUser => ({
  id: u.id,
  email: u.email,
  roles: u.roles,
});

const SEED_USERS: { id: string; email: string; password: string; roles: Role[] }[] = [
  { id: 'user-1', email: 'admin@campus.edu', password: 'Admin12345', roles: ['ADMIN'] },
  { id: 'user-10', email: 'organizer1@campus.edu', password: 'Organizer123', roles: ['ORGANIZER'] },
  { id: 'user-20', email: 'organizer2@campus.edu', password: 'Organizer123', roles: ['ORGANIZER'] },
  { id: 'user-30', email: 'student1@campus.edu', password: 'Student1234', roles: ['STUDENT'] },
];

@Injectable()
export class UsersService implements OnModuleInit {
  private users: User[] = [];

  async onModuleInit() {
    if (process.env.NODE_ENV === 'production') return;
    for (const s of SEED_USERS) {
      this.users.push({
        id: s.id,
        email: s.email,
        passwordHash: await argon2.hash(s.password),
        roles: s.roles,
        refreshHash: null,
      });
    }
  }

  findByEmail(email: string): User | undefined {
    return this.users.find((u) => u.email === email.toLowerCase());
  }

  findById(id: string): User | undefined {
    return this.users.find((u) => u.id === id);
  }

  create(email: string, passwordHash: string): User {
    const user: User = {
      id: randomUUID(),
      email: email.toLowerCase(),
      passwordHash,
      roles: ['STUDENT'],
      refreshHash: null,
    };
    this.users.push(user);
    return user;
  }

  setRefreshHash(id: string, refreshHash: string | null): void {
    const user = this.findById(id);
    if (user) user.refreshHash = refreshHash;
  }
}