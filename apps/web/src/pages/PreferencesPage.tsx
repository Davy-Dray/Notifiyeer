import { SlidersHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import { ChannelBadge } from "../components/domain/ChannelBadge";
import { PriorityBadge } from "../components/domain/PriorityBadge";
import { Badge } from "../components/ui/Badge";
import { buttonVariants } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";

export function PreferencesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Preferences</h1>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            Configure preferred delivery channels and timezone-aware quiet hours with urgent bypass.
          </p>
        </div>
        <Badge tone="slate">Planned · Slices 4 & 5</Badge>
      </div>

      <EmptyState
        icon={SlidersHorizontal}
        title="Channel routing and quiet hours arrive in Slices 4 and 5"
        description="Users will choose their preferred channel (real Email via Mailpit, or simulated SMS and Push) and define local quiet hours windows that hold normal and low priority notifications while allowing urgent alerts through immediately."
        meta={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <ChannelBadge channel="email" />
            <ChannelBadge channel="sms" />
            <ChannelBadge channel="push" />
            <PriorityBadge priority="urgent" />
          </div>
        }
        action={
          <Link to="/" className={buttonVariants({ variant: "secondary" })}>
            Return to Overview
          </Link>
        }
      />
    </div>
  );
}
