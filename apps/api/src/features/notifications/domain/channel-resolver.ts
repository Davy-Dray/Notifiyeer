import type { NotificationChannel } from "@notifyeer/shared";

export interface ChannelPreferenceInput {
  channel: NotificationChannel;
  enabled: boolean;
  address: string | null;
}

export interface DeliveryTarget {
  channel: NotificationChannel;
  recipientAddress: string;
}

const CHANNEL_ORDER: readonly NotificationChannel[] = ["email", "sms", "push"];

export function resolveDeliveryTargets(
  userEmail: string,
  preferences: readonly ChannelPreferenceInput[],
): DeliveryTarget[] {
  const prefByChannel = new Map<NotificationChannel, ChannelPreferenceInput>();
  for (const pref of preferences) {
    prefByChannel.set(pref.channel, pref);
  }

  const targets: DeliveryTarget[] = [];

  for (const channel of CHANNEL_ORDER) {
    const pref = prefByChannel.get(channel);
    if (!pref?.enabled) {
      continue;
    }

    const trimmedAddress = pref.address?.trim() ?? "";

    if (channel === "email") {
      targets.push({
        channel: "email",
        recipientAddress: trimmedAddress.length > 0 ? trimmedAddress : userEmail,
      });
      continue;
    }

    if (trimmedAddress.length > 0) {
      targets.push({
        channel,
        recipientAddress: trimmedAddress,
      });
    }
  }

  if (targets.length === 0) {
    return [{ channel: "email", recipientAddress: userEmail }];
  }

  return targets;
}
