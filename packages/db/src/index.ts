import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export type {
  Delivery,
  DeliveryAttempt,
  DeliveryAttemptStatus,
  DeliveryStatus,
  Notification,
  NotificationChannel,
  NotificationPriority,
  Subject,
  Subscription,
  User,
  UserChannelPreference,
  UserQuietHours,
  UserRole,
} from "@prisma/client";
export { Prisma, PrismaClient };
