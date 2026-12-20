import type { UserDto } from "@notifyeer/shared";
import { describe, expect, it } from "vitest";
import { ConflictError, UnauthorizedError } from "../../../shared/errors.js";
import type {
  AuthUserRepository,
  PasswordHasher,
  StoredAuthUser,
  TokenService,
} from "../domain/auth-types.js";
import { AuthUseCases } from "./auth-use-cases.js";

function createInMemoryDeps() {
  const store = new Map<string, StoredAuthUser>();

  const users: AuthUserRepository = {
    findByEmail: async (email) => store.get(email) ?? null,
    findById: async (id) => {
      for (const entry of store.values()) {
        if (entry.dto.id === id) return entry.dto;
      }
      return null;
    },
    createMemberWithDefaultPreferences: async (input) => {
      const now = new Date().toISOString();
      const dto: UserDto = {
        id: "11111111-1111-4111-8111-111111111111",
        email: input.email,
        displayName: input.displayName,
        role: "member",
        createdAt: now,
        updatedAt: now,
      };
      store.set(input.email, { dto, passwordHash: input.passwordHash });
      return dto;
    },
  };

  const hasher: PasswordHasher = {
    hash: async (plain) => `hashed:${plain}`,
    compare: async (plain, hash) => hash === `hashed:${plain}`,
  };

  const tokenService: TokenService = {
    sign: async (payload) => `token:${payload.id}:${payload.role}`,
    verify: async () => ({
      id: "11111111-1111-4111-8111-111111111111",
      role: "member",
      email: "new@notifyeer.local",
    }),
  };

  return { useCases: new AuthUseCases(users, hasher, tokenService), store };
}

describe("AuthUseCases (AC-1)", () => {
  it("registers a member with normalized email and rejects duplicates with ConflictError", async () => {
    const { useCases } = createInMemoryDeps();

    const first = await useCases.register({
      email: "  NewUser@Notifyeer.Local ",
      password: "Password123!",
      displayName: "  New User  ",
    });

    expect(first.user.email).toBe("newuser@notifyeer.local");
    expect(first.user.displayName).toBe("New User");
    expect(first.user.role).toBe("member");
    expect(first.token).toContain(":member");

    await expect(
      useCases.register({
        email: "newuser@notifyeer.local",
        password: "Password123!",
        displayName: "Another",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("returns identical UnauthorizedError for unknown email and wrong password", async () => {
    const { useCases } = createInMemoryDeps();
    await useCases.register({
      email: "alice@notifyeer.local",
      password: "Password123!",
      displayName: "Alice",
    });

    await expect(
      useCases.login({ email: "unknown@notifyeer.local", password: "Password123!" }),
    ).rejects.toThrow(new UnauthorizedError("Invalid email or password"));

    await expect(
      useCases.login({ email: "alice@notifyeer.local", password: "WrongPassword!" }),
    ).rejects.toThrow(new UnauthorizedError("Invalid email or password"));
  });

  it("throws UnauthorizedError from getMe when user was deleted", async () => {
    const { useCases } = createInMemoryDeps();
    await expect(useCases.getMe("99999999-9999-4999-8999-999999999999")).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });
});
