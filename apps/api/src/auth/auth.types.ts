import type { User } from '../generated/prisma/client';

export const publicUser = (u: User) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  phone: u.phone,
  role: u.role,
});

export type PublicUser = ReturnType<typeof publicUser>;

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  expiresAt: string;
  user: PublicUser;
}
