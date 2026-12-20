import {
  DeliveryStatusSchema,
  NotificationChannelSchema,
  NotificationPrioritySchema,
  UserRoleSchema,
} from "@notifyeer/shared";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CHANNEL_CONFIG, ChannelBadge } from "./ChannelBadge";
import { DELIVERY_STATUS_CONFIG, DeliveryStatusBadge } from "./DeliveryStatusBadge";
import { PRIORITY_CONFIG, PriorityBadge } from "./PriorityBadge";
import { ROLE_CONFIG, RoleBadge } from "./RoleBadge";

describe("Exhaustive domain badges", () => {
  it("renders readable label and SVG icon for every DeliveryStatus", () => {
    for (const status of DeliveryStatusSchema.options) {
      const { container, unmount } = render(<DeliveryStatusBadge status={status} />);
      const expectedLabel = DELIVERY_STATUS_CONFIG[status].label;
      expect(screen.getByText(expectedLabel)).toBeInTheDocument();
      const svg = container.querySelector("svg");
      expect(svg).not.toBeNull();
      expect(svg).toHaveAttribute("aria-hidden", "true");
      unmount();
    }
  });

  it("renders readable label and SVG icon for every NotificationPriority", () => {
    for (const priority of NotificationPrioritySchema.options) {
      const { container, unmount } = render(<PriorityBadge priority={priority} />);
      const expectedLabel = PRIORITY_CONFIG[priority].label;
      expect(screen.getByText(expectedLabel)).toBeInTheDocument();
      const svg = container.querySelector("svg");
      expect(svg).not.toBeNull();
      expect(svg).toHaveAttribute("aria-hidden", "true");
      unmount();
    }
  });

  it("renders readable label and SVG icon for every NotificationChannel", () => {
    for (const channel of NotificationChannelSchema.options) {
      const { container, unmount } = render(<ChannelBadge channel={channel} />);
      const expectedLabel = CHANNEL_CONFIG[channel].label;
      expect(screen.getByText(expectedLabel)).toBeInTheDocument();
      const svg = container.querySelector("svg");
      expect(svg).not.toBeNull();
      expect(svg).toHaveAttribute("aria-hidden", "true");
      unmount();
    }
  });

  it("renders readable label and SVG icon for every UserRole", () => {
    for (const userRole of UserRoleSchema.options) {
      const { container, unmount } = render(<RoleBadge userRole={userRole} />);
      const expectedLabel = ROLE_CONFIG[userRole].label;
      expect(screen.getByText(expectedLabel)).toBeInTheDocument();
      const svg = container.querySelector("svg");
      expect(svg).not.toBeNull();
      expect(svg).toHaveAttribute("aria-hidden", "true");
      unmount();
    }
  });
});
