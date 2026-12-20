import type { UserDto } from "@notifyeer/shared";
import type { UserListRepository } from "../domain/user-repository.js";

export class ListUsersUseCase {
  constructor(private readonly users: UserListRepository) {}

  async execute(limit: number): Promise<{ data: UserDto[] }> {
    const data = await this.users.listUsers(limit);
    return { data };
  }
}
