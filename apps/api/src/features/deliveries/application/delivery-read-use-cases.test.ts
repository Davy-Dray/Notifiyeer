import type { DeliveryDetailDto } from "@notifyeer/shared";
import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "../../../shared/errors.js";
import type { AuthUserContext } from "../../auth/domain/auth-types.js";
import type { DeliveryReadRepository } from "../domain/delivery-repository.js";
import { DeliveryReadUseCases } from "./delivery-read-use-cases.js";

const ADMIN: AuthUserContext = {
  id: "11111111-1111-4111-8111-111111111111",
  role: "admin",
  email: "admin@notifyeer.local",
};

const MEMBER: AuthUserContext = {
  id: "22222222-2222-4222-8222-222222222222",
  role: "member",
  email: "alice@notifyeer.local",
};

const OTHER_USER_ID = "33333333-3333-4333-8333-333333333333";

function makeDetail(userId: string): DeliveryDetailDto {
  const now = new Date().toISOString();
  return {
    id: "44444444-4444-4444-8444-444444444444",
    notificationId: "55555555-5555-4555-8555-555555555555",
    userId,
    channel: "email",
    recipientAddress: "bob@notifyeer.local",
    priority: "normal",
    status: "sent",
    attemptCount: 1,
    maxAttempts: 3,
    processingStartedAt: now,
    heldUntil: null,
    nextRetryAt: null,
    sentAt: now,
    deadLetteredAt: null,
    lastError: null,
    createdAt: now,
    updatedAt: now,
    notification: {
      id: "55555555-5555-4555-8555-555555555555",
      title: "Alert",
      body: "Body",
      priority: "normal",
      metadata: null,
      createdByUserId: ADMIN.id,
      createdAt: now,
    },
  };
}

describe("DeliveryReadUseCases (covers: AC-2, AC-6)", () => {
  it("scopes listDeliveries to own userId for member and leaves unscoped for admin", async () => {
    const receivedUserIds: Array<string | undefined> = [];
    const repo: DeliveryReadRepository = {
      listDeliveries: async (input) => {
        receivedUserIds.push(input.userId);
        return { data: [], nextCursor: null };
      },
      findDeliveryWithNotification: async () => null,
      findDeliveryOwner: async () => null,
      listAttemptsByDeliveryId: async () => [],
    };

    const useCases = new DeliveryReadUseCases(repo);
    await useCases.listDeliveries({ authUser: ADMIN, limit: 20 });
    await useCases.listDeliveries({ authUser: MEMBER, limit: 20 });

    expect(receivedUserIds).toEqual([undefined, MEMBER.id]);
  });

  it("throws ForbiddenError when member requests another user's delivery or attempts", async () => {
    const repo: DeliveryReadRepository = {
      listDeliveries: async () => ({ data: [], nextCursor: null }),
      findDeliveryWithNotification: async () => makeDetail(OTHER_USER_ID),
      findDeliveryOwner: async () => ({
        id: "44444444-4444-4444-8444-444444444444",
        userId: OTHER_USER_ID,
      }),
      listAttemptsByDeliveryId: async () => [],
    };

    const useCases = new DeliveryReadUseCases(repo);

    await expect(
      useCases.getDeliveryById({
        authUser: MEMBER,
        deliveryId: "44444444-4444-4444-8444-444444444444",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      useCases.listDeliveryAttempts({
        authUser: MEMBER,
        deliveryId: "44444444-4444-4444-8444-444444444444",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("throws NotFoundError when delivery does not exist", async () => {
    const repo: DeliveryReadRepository = {
      listDeliveries: async () => ({ data: [], nextCursor: null }),
      findDeliveryWithNotification: async () => null,
      findDeliveryOwner: async () => null,
      listAttemptsByDeliveryId: async () => [],
    };

    const useCases = new DeliveryReadUseCases(repo);

    await expect(
      useCases.getDeliveryById({
        authUser: ADMIN,
        deliveryId: "44444444-4444-4444-8444-444444444444",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
