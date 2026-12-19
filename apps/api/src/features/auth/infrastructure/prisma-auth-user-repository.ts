import { Prisma, type PrismaClient } from "@notifyeer/db";
import type { UserDto } from "@notifyeer/shared";
import { ConflictError } from "../../../shared/errors.js";
import { toUserDto } from "../../../shared/mappers.js";
import type { AuthUserRepository, StoredAuthUser } from "../domain/auth-types.js";

export class PrismaAuthUserRepository implements AuthUserRepository {
  constructor(private readonly db: PrismaClient) {}

  async findByEmail(email: string): Promise<StoredAuthUser | null> {
    const user = await this.db.user.findUnique({ where: { email } });
    if (!user) return null;
    return {
      dto: toUserDto(user),
      passwordHash: user.passwordHash,
    };
  }

  async findById(id: string): Promise<UserDto | null> {
    const user = await this.db.user.findUnique({ where: { id } });
    return user ? toUserDto(user) : null;
  }

  async createMemberWithDefaultPreferences(input: {
    email: string;
    passwordHash: string;
    displayName: string;
  }): Promise<UserDto> {
    try {
      const created = await this.db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: input.email,
            passwordHash: input.passwordHash,
            displayName: input.displayName,
            role: "member",
          },
        });

        await tx.userChannelPreference.createMany({
          data: [
            {
              userId: user.id,
              channel: "email",
              enabled: true,
              address: input.email,
            },
            {
              userId: user.id,
              channel: "sms",
              enabled: false,
              address: null,
            },
            {
              userId: user.id,
              channel: "push",
              enabled: false,
              address: null,
            },
          ],
        });

        return user;
      });

      return toUserDto(created);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new ConflictError("An account with this email already exists");
      }
      throw err;
    }
  }
}
