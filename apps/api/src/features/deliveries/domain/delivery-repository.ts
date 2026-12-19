import type { DeliveryAttemptDto, DeliveryDetailDto, DeliveryDto } from "@notifyeer/shared";
import type { DeliveryCursor } from "./cursor.js";

export interface DeliveryReadRepository {
  listDeliveries(input: {
    userId?: string;
    cursor?: DeliveryCursor;
    limit: number;
  }): Promise<{ data: DeliveryDto[]; nextCursor: string | null }>;
  findDeliveryWithNotification(id: string): Promise<DeliveryDetailDto | null>;
  findDeliveryOwner(id: string): Promise<{ id: string; userId: string } | null>;
  listAttemptsByDeliveryId(deliveryId: string): Promise<DeliveryAttemptDto[]>;
}
