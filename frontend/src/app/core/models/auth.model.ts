export type UserRole = 'ADMIN' | 'HR' | 'MANAGER' | 'EMPLOYEE';

export interface AppUser {
  id: number;
  username: string;
  fullName: string;
  role: UserRole;
  active: boolean;
}

export interface AuthSession {
  token: string;
  tokenType: 'Bearer';
  user: AppUser;
}

export interface CreateUserPayload {
  username: string;
  fullName: string;
  password: string;
  role: UserRole;
}
