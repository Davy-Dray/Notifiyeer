import type { UserDto, UserRole } from "@notifyeer/shared";

export interface AuthUserContext {
  id: string;
  role: UserRole;
  email: string;
}

export interface StoredAuthUser {
  dto: UserDto;
  passwordHash: string;
}

export interface PasswordHasher {
  hash(plainText: string): Promise<string>;
  compare(plainText: string, hash: string): Promise<boolean>;
}

export interface TokenService {
  sign(payload: AuthUserContext): Promise<string>;
  verify(token: string): Promise<AuthUserContext>;
}

export interface AuthUserRepository {
  findByEmail(email: string): Promise<StoredAuthUser | null>;
  findById(id: string): Promise<UserDto | null>;
  createMemberWithDefaultPreferences(input: {
    email: string;
    passwordHash: string;
    displayName: string;
  }): Promise<UserDto>;
}
