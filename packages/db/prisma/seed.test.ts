import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/index.js";

const execFileAsync = promisify(execFile);

describe("packages/db/prisma/seed.ts CLI (covers: AC-4)", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("refuses to run when NODE_ENV is production", async () => {
    await expect(
      execFileAsync("pnpm", ["--filter", "@notifyeer/db", "seed"], {
        env: {
          ...process.env,
          NODE_ENV: "production",
        },
      }),
    ).rejects.toMatchObject({
      stderr: expect.stringContaining("Refusing to run local development seed script"),
    });
  });

  it("seeds deterministic fixtures idempotently across two consecutive runs", async () => {
    const first = await execFileAsync("pnpm", ["--filter", "@notifyeer/db", "seed"], {
      env: { ...process.env, NODE_ENV: "development" },
    });
    expect(first.stdout).toContain(
      "Seeded 3 users, 2 subjects, 3 subscriptions, and 1 quiet hours window.",
    );

    const second = await execFileAsync("pnpm", ["--filter", "@notifyeer/db", "seed"], {
      env: { ...process.env, NODE_ENV: "development" },
    });
    expect(second.stdout).toContain(
      "Seeded 3 users, 2 subjects, 3 subscriptions, and 1 quiet hours window.",
    );

    const seededUsers = await prisma.user.findMany({
      where: {
        email: {
          in: ["admin@notifyeer.local", "alice@notifyeer.local", "bob@notifyeer.local"],
        },
      },
      include: {
        channelPreferences: true,
        quietHours: true,
      },
    });
    expect(seededUsers).toHaveLength(3);

    for (const user of seededUsers) {
      expect(user.channelPreferences).toHaveLength(3);
      const emailPref = user.channelPreferences.find((pref) => pref.channel === "email");
      const smsPref = user.channelPreferences.find((pref) => pref.channel === "sms");
      const pushPref = user.channelPreferences.find((pref) => pref.channel === "push");
      expect(emailPref?.enabled).toBe(true);
      expect(smsPref?.enabled).toBe(false);
      expect(pushPref?.enabled).toBe(false);
    }

    const alice = seededUsers.find((user) => user.email === "alice@notifyeer.local");
    expect(alice?.quietHours).toMatchObject({
      enabled: true,
      startTime: "22:00",
      endTime: "07:00",
      timezone: "America/New_York",
    });

    const seededSubjects = await prisma.subject.findMany({
      where: { slug: { in: ["billing-alerts", "system-updates"] } },
    });
    expect(seededSubjects).toHaveLength(2);
  });
});
