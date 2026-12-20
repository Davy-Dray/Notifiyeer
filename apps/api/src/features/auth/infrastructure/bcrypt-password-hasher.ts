import bcrypt from "bcryptjs";
import type { PasswordHasher } from "../domain/auth-types.js";

const BCRYPT_ROUNDS = 10;

export class BcryptPasswordHasher implements PasswordHasher {
  async hash(plainText: string): Promise<string> {
    return bcrypt.hash(plainText, BCRYPT_ROUNDS);
  }

  async compare(plainText: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plainText, hash);
  }
}
