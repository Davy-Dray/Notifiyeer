import type {
  DeliveryDetailDto,
  ListDeliveriesResponse,
  ListDeliveryAttemptsResponse,
} from "@notifyeer/shared";
import { ForbiddenError, NotFoundError } from "../../../shared/errors.js";
import type { AuthUserContext } from "../../auth/domain/auth-types.js";
import { decodeDeliveryCursor } from "../domain/cursor.js";
import type { DeliveryReadRepository } from "../domain/delivery-repository.js";

export class DeliveryReadUseCases {
  constructor(private readonly repository: DeliveryReadRepository) {}

  async listDeliveries(input: {
    authUser: AuthUserContext;
    cursor?: string;
    limit: number;
  }): Promise<ListDeliveriesResponse> {
    const decodedCursor = input.cursor ? decodeDeliveryCursor(input.cursor) : undefined;
    const scopedUserId = input.authUser.role === "admin" ? undefined : input.authUser.id;

    return this.repository.listDeliveries({
      userId: scopedUserId,
      cursor: decodedCursor,
      limit: input.limit,
    });
  }

  async getDeliveryById(input: {
    authUser: AuthUserContext;
    deliveryId: string;
  }): Promise<DeliveryDetailDto> {
    const detail = await this.repository.findDeliveryWithNotification(input.deliveryId);
    if (!detail) {
      throw new NotFoundError("Delivery not found");
    }
    if (input.authUser.role !== "admin" && detail.userId !== input.authUser.id) {
      throw new ForbiddenError("You do not have permission to view this delivery");
    }
    return detail;
  }

  async listDeliveryAttempts(input: {
    authUser: AuthUserContext;
    deliveryId: string;
  }): Promise<ListDeliveryAttemptsResponse> {
    const owner = await this.repository.findDeliveryOwner(input.deliveryId);
    if (!owner) {
      throw new NotFoundError("Delivery not found");
    }
    if (input.authUser.role !== "admin" && owner.userId !== input.authUser.id) {
      throw new ForbiddenError("You do not have permission to view attempts for this delivery");
    }

    const data = await this.repository.listAttemptsByDeliveryId(input.deliveryId);
    return { data };
  }
}
