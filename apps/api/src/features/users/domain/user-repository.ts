import type { UserDto } from "@notifyeer/shared";

export interface UserListRepository {
  listUsers(limit: number): Promise<UserDto[]>;
}
