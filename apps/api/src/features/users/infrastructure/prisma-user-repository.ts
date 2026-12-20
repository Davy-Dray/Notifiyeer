import type { PrismaClient } from "@notifyeer/db";
import type { UserDto } from "@notifyeer/shared";
import { toUserDto } from "../../../shared/mappers.js";
import type { UserListRepository } from "../domain/user-repository.js";

export class PrismaUserRepository implements UserListRepository {
  constructor(private readonly db: PrismaClient) {}

  async listUsers(limit: number): Promise<UserDto[]> {
    const users = await this.db.user.findMany({
      orderBy: [{ displayName: "asc" }, { email: "asc" }],
      take: limit,
    });
    return users.map(toUserDto);
  }
}
