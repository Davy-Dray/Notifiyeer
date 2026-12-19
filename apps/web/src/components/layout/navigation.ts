import {
  Activity,
  BellRing,
  LayoutDashboard,
  type LucideIcon,
  Palette,
  SlidersHorizontal,
  Users,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  description: string;
  icon: LucideIcon;
  adminOnly?: boolean;
  devOnly?: boolean;
}

export const CORE_NAV_ITEMS: ReadonlyArray<NavItem> = [
  {
    to: "/",
    label: "Overview",
    description: "Stack readiness and direct send",
    icon: LayoutDashboard,
  },
  {
    to: "/topics",
    label: "Topics",
    description: "Subject subscriptions and fanout",
    icon: BellRing,
  },
  {
    to: "/logs",
    label: "Delivery Logs",
    description: "Delivery status and retry history",
    icon: Activity,
  },
  {
    to: "/preferences",
    label: "Preferences",
    description: "Channels and quiet hours",
    icon: SlidersHorizontal,
  },
  {
    to: "/users",
    label: "Users",
    description: "Directory and roles",
    icon: Users,
    adminOnly: true,
  },
];

export const DEV_NAV_ITEM: NavItem = {
  to: "/design",
  label: "Design System",
  description: "Component and badge gallery",
  icon: Palette,
  devOnly: true,
};

export function getVisibleNavItems(): ReadonlyArray<NavItem> {
  return import.meta.env.DEV ? [...CORE_NAV_ITEMS, DEV_NAV_ITEM] : CORE_NAV_ITEMS;
}
