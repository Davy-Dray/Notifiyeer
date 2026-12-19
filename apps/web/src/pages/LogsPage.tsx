import { Activity } from "lucide-react";
import { Link } from "react-router-dom";
import { ChannelBadge } from "../components/domain/ChannelBadge";
import { DeliveryStatusBadge } from "../components/domain/DeliveryStatusBadge";
import { PriorityBadge } from "../components/domain/PriorityBadge";
import { Badge } from "../components/ui/Badge";
import { buttonVariants } from "../components/ui/Button";
import { Card, CardContent } from "../components/ui/Card";
import { ConnectionIndicator } from "../components/ui/ConnectionIndicator";
import { EmptyState } from "../components/ui/EmptyState";
import { Select } from "../components/ui/Select";

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "queued", label: "Queued" },
  { value: "held", label: "Held" },
  { value: "processing", label: "Processing" },
  { value: "sent", label: "Sent" },
  { value: "failed", label: "Failed" },
  { value: "dead_letter", label: "Dead Letter" },
];

const PRIORITY_OPTIONS = [
  { value: "all", label: "All priorities" },
  { value: "urgent", label: "Urgent" },
  { value: "high", label: "High" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Low" },
];

const CHANNEL_OPTIONS = [
  { value: "all", label: "All channels" },
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
  { value: "push", label: "Push" },
];

export function LogsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Delivery Logs</h1>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            Inspect delivery lifecycle transitions, retry attempts, and dead-letter diagnostics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ConnectionIndicator state="offline" label="SSE standby" />
          <Badge tone="slate">Slices 1, 6 & 7</Badge>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-3">
          <Select
            label="Delivery status"
            defaultValue="all"
            options={STATUS_OPTIONS}
            disabled
            hint="Filter activates with delivery logs API"
          />
          <Select label="Priority" defaultValue="all" options={PRIORITY_OPTIONS} disabled />
          <Select label="Channel" defaultValue="all" options={CHANNEL_OPTIONS} disabled />
        </CardContent>
      </Card>

      <EmptyState
        icon={Activity}
        title="No delivery logs yet"
        description="Delivery records will appear here as soon as Slice 1 sends your first direct notification, with retry timelines in Slice 6 and real-time SSE filtering in Slice 7."
        meta={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <DeliveryStatusBadge status="queued" />
            <DeliveryStatusBadge status="sent" />
            <PriorityBadge priority="urgent" />
            <ChannelBadge channel="email" />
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
