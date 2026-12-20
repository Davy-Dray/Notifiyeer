import { NotificationChannel, PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const BCRYPT_COST = 10;
const DEFAULT_DEV_PASSWORD = "Password123!";

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run local development seed script when NODE_ENV=production.");
  }

  const prisma = new PrismaClient();

  try {
    const rawPassword = process.env.SEED_DEFAULT_PASSWORD || DEFAULT_DEV_PASSWORD;
    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_COST);

    const userFixtures = [
      {
        email: "admin@notifyeer.local",
        displayName: "Notifyeer Admin",
        role: UserRole.admin,
      },
      {
        email: "alice@notifyeer.local",
        displayName: "Alice Member",
        role: UserRole.member,
      },
      {
        email: "bob@notifyeer.local",
        displayName: "Bob Member",
        role: UserRole.member,
      },
    ] as const;

    const usersByEmail = new Map<string, { id: string; email: string }>();

    for (const fixture of userFixtures) {
      const user = await prisma.user.upsert({
        where: { email: fixture.email },
        update: {
          displayName: fixture.displayName,
          role: fixture.role,
          passwordHash,
        },
        create: {
          email: fixture.email,
          displayName: fixture.displayName,
          role: fixture.role,
          passwordHash,
        },
      });
      usersByEmail.set(user.email, { id: user.id, email: user.email });

      const channelDefaults: Array<{ channel: NotificationChannel; enabled: boolean }> = [
        { channel: NotificationChannel.email, enabled: true },
        { channel: NotificationChannel.sms, enabled: false },
        { channel: NotificationChannel.push, enabled: false },
      ];

      for (const pref of channelDefaults) {
        await prisma.userChannelPreference.upsert({
          where: {
            userId_channel: {
              userId: user.id,
              channel: pref.channel,
            },
          },
          update: {},
          create: {
            userId: user.id,
            channel: pref.channel,
            enabled: pref.enabled,
            address: null,
          },
        });
      }
    }

    const subjectFixtures = [
      {
        slug: "billing-alerts",
        name: "Billing Alerts",
        description: "Invoices, payment confirmations, and billing issues.",
      },
      {
        slug: "system-updates",
        name: "System Updates",
        description: "Scheduled maintenance, releases, and service status.",
      },
    ] as const;

    const subjectsBySlug = new Map<string, { id: string; slug: string }>();

    for (const fixture of subjectFixtures) {
      const subject = await prisma.subject.upsert({
        where: { slug: fixture.slug },
        update: {
          name: fixture.name,
          description: fixture.description,
        },
        create: {
          slug: fixture.slug,
          name: fixture.name,
          description: fixture.description,
        },
      });
      subjectsBySlug.set(subject.slug, { id: subject.id, slug: subject.slug });
    }

    const alice = usersByEmail.get("alice@notifyeer.local");
    const bob = usersByEmail.get("bob@notifyeer.local");
    const billingAlerts = subjectsBySlug.get("billing-alerts");
    const systemUpdates = subjectsBySlug.get("system-updates");

    if (!alice || !bob || !billingAlerts || !systemUpdates) {
      throw new Error("Expected seeded users and subjects to exist.");
    }

    const subscriptionPairs = [
      { userId: alice.id, subjectId: billingAlerts.id },
      { userId: alice.id, subjectId: systemUpdates.id },
      { userId: bob.id, subjectId: systemUpdates.id },
    ];

    for (const pair of subscriptionPairs) {
      await prisma.subscription.upsert({
        where: {
          userId_subjectId: {
            userId: pair.userId,
            subjectId: pair.subjectId,
          },
        },
        update: {},
        create: pair,
      });
    }

    await prisma.userQuietHours.upsert({
      where: { userId: alice.id },
      update: {
        enabled: true,
        startTime: "22:00",
        endTime: "07:00",
        timezone: "America/New_York",
      },
      create: {
        userId: alice.id,
        enabled: true,
        startTime: "22:00",
        endTime: "07:00",
        timezone: "America/New_York",
      },
    });

    console.log(
      `Seeded ${usersByEmail.size} users, ${subjectsBySlug.size} subjects, ${subscriptionPairs.length} subscriptions, and 1 quiet hours window.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Failed to seed database:", error);
  process.exitCode = 1;
});
