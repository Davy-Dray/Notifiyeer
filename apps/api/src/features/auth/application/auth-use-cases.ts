import type { AuthResponse, LoginRequest, RegisterRequest, UserDto } from "@notifyeer/shared";
import { ConflictError, UnauthorizedError } from "../../../shared/errors.js";
import type { AuthUserRepository, PasswordHasher, TokenService } from "../domain/auth-types.js";

export class AuthUseCases {
  constructor(
    private readonly users: AuthUserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async register(input: RegisterRequest): Promise<AuthResponse> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = await this.users.createMemberWithDefaultPreferences({
      email: normalizedEmail,
      passwordHash,
      displayName: input.displayName.trim(),
    });

    const token = await this.tokenService.sign({
      id: user.id,
      role: user.role,
      email: user.email,
    });

    return { token, user };
  }

  async login(input: LoginRequest): Promise<AuthResponse> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const stored = await this.users.findByEmail(normalizedEmail);
    if (!stored) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const valid = await this.passwordHasher.compare(input.password, stored.passwordHash);
    if (!valid) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const token = await this.tokenService.sign({
      id: stored.dto.id,
      role: stored.dto.role,
      email: stored.dto.email,
    });

    return { token, user: stored.dto };
  }

  async getMe(userId: string): Promise<UserDto> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedError("Authentication required");
    }
    return user;
  }
}
