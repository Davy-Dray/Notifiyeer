import { Prisma, type PrismaClient } from "@notifyeer/db";
import type {
  DeliveryAttemptDto,
  DeliveryDetailDto,
  DeliveryDto,
  DeliveryStatus,
  NotificationChannel,
  NotificationPriority,
} from "@notifyeer/shared";
import { toDeliveryAttemptDto, toDeliveryDetailDto } from "../../../shared/mappers.js";
import { type DeliveryCursor, encodeDeliveryCursor } from "../domain/cursor.js";
import type { DeliveryReadRepository } from "../domain/delivery-repository.js";

interface RawDeliveryRow {
  id: string;
  notification_id: string;
  user_id: string;
  channel: NotificationChannel;
  recipient_address: string;
  priority: NotificationPriority;
  status: DeliveryStatus;
  attempt_count: number;
  max_attempts: number;
  processing_started_at: Date | null;
  held_until: Date | null;
  next_retry_at: Date | null;
  sent_at: Date | null;
  dead_lettered_at: Date | null;
  last_error: string | null;
  created_at: Date;
  updated_at: Date;
  created_at_us: string;
}

function mapRawRowToDto(row: RawDeliveryRow): DeliveryDto {
  return {
    id: row.id,
    notificationId: row.notification_id,
    userId: row.user_id,
    channel: row.channel,
    recipientAddress: row.recipient_address,
    priority: row.priority,
    status: row.status,
    attemptCount: row.attempt_count,
    maxAttempts: row.max_attempts,
    processingStartedAt: row.processing_started_at?.toISOString() ?? null,
    heldUntil: row.held_until?.toISOString() ?? null,
    nextRetryAt: row.next_retry_at?.toISOString() ?? null,
    sentAt: row.sent_at?.toISOString() ?? null,
    deadLetteredAt: row.dead_lettered_at?.toISOString() ?? null,
    lastError: row.last_error,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export class PrismaDeliveryRepository implements DeliveryReadRepository {
  constructor(private readonly db: PrismaClient) {}

  async listDeliveries(input: {
    userId?: string;
    cursor?: DeliveryCursor;
    limit: number;
  }): Promise<{ data: DeliveryDto[]; nextCursor: string | null }> {
    const conditions: Prisma.Sql[] = [];

    if (input.userId) {
      conditions.push(Prisma.sql`user_id = ${input.userId}::uuid`);
    }

    if (input.cursor) {
      conditions.push(
        Prisma.sql`(created_at, id) < (${input.cursor.createdAtUs}::timestamptz, ${input.cursor.id}::uuid)`,
      );
    }

    const whereClause =
      conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;

    const takePlusOne = input.limit + 1;
    const rows = await this.db.$queryRaw<RawDeliveryRow[]>`
      SELECT
        id,
        notification_id,
        user_id,
        channel,
        recipient_address,
        priority,
        status,
        attempt_count,
        max_attempts,
        processing_started_at,
        held_until,
        next_retry_at,
        sent_at,
        dead_lettered_at,
        last_error,
        created_at,
        updated_at,
        to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_us
      FROM deliveries
      ${whereClause}
      ORDER BY created_at DESC, id DESC
      LIMIT ${takePlusOne}
    `;

    const hasMore = rows.length > input.limit;
    const pageRows = hasMore ? rows.slice(0, input.limit) : rows;
    const lastRow = pageRows[pageRows.length - 1];

    const nextCursor =
      hasMore && lastRow
        ? encodeDeliveryCursor({
            createdAtUs: lastRow.created_at_us,
            id: lastRow.id,
          })
        : null;

    return {
      data: pageRows.map(mapRawRowToDto),
      nextCursor,
    };
  }

  async findDeliveryWithNotification(id: string): Promise<DeliveryDetailDto | null> {
    const delivery = await this.db.delivery.findUnique({
      where: { id },
      include: { notification: true },
    });
    if (!delivery) return null;
    return toDeliveryDetailDto(delivery, delivery.notification);
  }

  async findDeliveryOwner(id: string): Promise<{ id: string; userId: string } | null> {
    return this.db.delivery.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
  }

  async listAttemptsByDeliveryId(deliveryId: string): Promise<DeliveryAttemptDto[]> {
    const attempts = await this.db.deliveryAttempt.findMany({
      where: { deliveryId },
      orderBy: { attemptNumber: "asc" },
    });
    return attempts.map(toDeliveryAttemptDto);
  }
}
