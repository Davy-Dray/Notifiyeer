import type {
  DeliveryStatus,
  NotificationChannel,
  NotificationPriority,
  UserRole,
} from "@notifyeer/shared";
import { Inbox, MoreHorizontal, PanelLeft, PanelRight, Sparkles } from "lucide-react";
import { useState } from "react";
import { ChannelBadge } from "../components/domain/ChannelBadge";
import { DeliveryStatusBadge } from "../components/domain/DeliveryStatusBadge";
import { PriorityBadge } from "../components/domain/PriorityBadge";
import { RoleBadge } from "../components/domain/RoleBadge";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/Card";
import { ConnectionIndicator } from "../components/ui/ConnectionIndicator";
import { DataTable, type DataTableColumn } from "../components/ui/DataTable";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/Dialog";
import { Drawer } from "../components/ui/Drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/DropdownMenu";
import { EmptyState } from "../components/ui/EmptyState";
import { Input } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { Switch } from "../components/ui/Switch";
import { Textarea } from "../components/ui/Textarea";
import { useToast } from "../components/ui/Toast";

interface SampleDeliveryRow {
  id: string;
  recipient: string;
  channel: NotificationChannel;
  priority: NotificationPriority;
  status: DeliveryStatus;
  attempts: number;
}

const SAMPLE_ROWS: ReadonlyArray<SampleDeliveryRow> = [
  {
    id: "del-01",
    recipient: "alice@notifyeer.local",
    channel: "email",
    priority: "urgent",
    status: "sent",
    attempts: 1,
  },
  {
    id: "del-02",
    recipient: "+1-555-0142",
    channel: "sms",
    priority: "high",
    status: "processing",
    attempts: 1,
  },
  {
    id: "del-03",
    recipient: "device:ios-9f3a",
    channel: "push",
    priority: "normal",
    status: "held",
    attempts: 0,
  },
  {
    id: "del-04",
    recipient: "ops@notifyeer.local",
    channel: "email",
    priority: "low",
    status: "dead_letter",
    attempts: 3,
  },
];

const DELIVERY_STATUSES: ReadonlyArray<DeliveryStatus> = [
  "queued",
  "held",
  "processing",
  "sent",
  "failed",
  "dead_letter",
];

const PRIORITIES: ReadonlyArray<NotificationPriority> = ["low", "normal", "high", "urgent"];
const CHANNELS: ReadonlyArray<NotificationChannel> = ["email", "sms", "push"];
const ROLES: ReadonlyArray<UserRole> = ["admin", "member"];

const TABLE_COLUMNS: ReadonlyArray<DataTableColumn<SampleDeliveryRow>> = [
  {
    id: "id",
    header: "Delivery ID",
    cell: (row) => <span className="font-mono text-xs text-ink-muted">{row.id}</span>,
  },
  {
    id: "recipient",
    header: "Recipient",
    cell: (row) => <span className="font-mono text-xs">{row.recipient}</span>,
  },
  {
    id: "channel",
    header: "Channel",
    cell: (row) => <ChannelBadge channel={row.channel} />,
  },
  {
    id: "priority",
    header: "Priority",
    cell: (row) => <PriorityBadge priority={row.priority} />,
  },
  {
    id: "status",
    header: "Status",
    cell: (row) => <DeliveryStatusBadge status={row.status} />,
  },
  {
    id: "attempts",
    header: "Attempts",
    align: "right",
    cell: (row) => <span className="font-mono text-xs">{row.attempts}</span>,
  },
];

export function DesignSystemPage() {
  const { toast } = useToast();
  const [selectedChannel, setSelectedChannel] = useState("email");
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(true);
  const [tableState, setTableState] = useState<"populated" | "loading" | "empty">("populated");
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Design System Gallery</h1>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            Interactive reference for all Notifyeer base components, Radix overlays, and exhaustive
            domain badges. Available in development builds only.
          </p>
        </div>
        <Badge tone="indigo">Dev preview</Badge>
      </div>

      {/* Domain Badges */}
      <Card>
        <CardHeader>
          <CardTitle>Exhaustive Domain Badges</CardTitle>
          <CardDescription>
            Every enum value from @notifyeer/shared pairs a semantic color token with an icon and
            readable text label.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Delivery Status
            </span>
            <div className="flex flex-wrap gap-2">
              {DELIVERY_STATUSES.map((status) => (
                <DeliveryStatusBadge key={status} status={status} />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Notification Priority
            </span>
            <div className="flex flex-wrap gap-2">
              {PRIORITIES.map((priority) => (
                <PriorityBadge key={priority} priority={priority} />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Notification Channel
            </span>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map((channel) => (
                <ChannelBadge key={channel} channel={channel} />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              User Role & SSE Connection
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ROLES.map((userRole) => (
                <RoleBadge key={userRole} userRole={userRole} />
              ))}
              <ConnectionIndicator state="live" />
              <ConnectionIndicator state="connecting" />
              <ConnectionIndicator state="offline" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Buttons */}
      <Card>
        <CardHeader>
          <CardTitle>Buttons</CardTitle>
          <CardDescription>Variants, sizes, loading, and disabled states.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="primary" loading>
              Sending
            </Button>
            <Button variant="secondary" disabled>
              Disabled
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm">
              Small
            </Button>
            <Button variant="primary" size="md">
              Medium
            </Button>
            <Button variant="primary" size="lg">
              Large
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Form Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Form Controls</CardTitle>
          <CardDescription>
            Accessible inputs, textarea, Radix Select, and Radix Switch with helper and error
            states.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-2">
          <Input
            label="Subject slug"
            placeholder="billing-alerts"
            hint="Lowercase alphanumeric kebab-case"
          />
          <Input
            label="Recipient email"
            defaultValue="invalid-email"
            error="Enter a valid email address"
          />
          <Select
            label="Preferred channel"
            value={selectedChannel}
            onValueChange={setSelectedChannel}
            options={[
              { value: "email", label: "Email (Mailpit)" },
              { value: "sms", label: "SMS (Simulated)" },
              { value: "push", label: "Push (Simulated)" },
            ]}
            hint={`Selected: ${selectedChannel}`}
          />
          <div className="flex items-center rounded-md border border-border bg-canvas px-4 py-3">
            <Switch
              label="Quiet hours"
              description="Hold normal and low priority alerts between 22:00 and 07:00"
              checked={quietHoursEnabled}
              onCheckedChange={setQuietHoursEnabled}
              className="w-full"
            />
          </div>
          <div className="md:col-span-2">
            <Textarea
              label="Notification message"
              placeholder="Write a concise alert payload..."
              hint="Supports plain text up to 1000 characters"
            />
          </div>
        </CardContent>
      </Card>

      {/* Alerts & Toasts */}
      <Card>
        <CardHeader>
          <CardTitle>Alerts & Toasts</CardTitle>
          <CardDescription>
            Inline feedback banners and ARIA live region toasts (polite auto-dismiss vs persistent
            error alert).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Alert
            variant="info"
            title="Info alert"
            description="Worker queue is polling normally."
          />
          <Alert
            variant="success"
            title="Success alert"
            description="Notification dispatched to Mailpit."
          />
          <Alert
            variant="warning"
            title="Warning alert"
            description="RabbitMQ consumer latency elevated."
          />
          <Alert
            variant="error"
            title="Error alert"
            description="Delivery moved to dead_letter after 3 failed attempts."
          />
        </CardContent>
        <CardFooter className="flex-wrap justify-start">
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast({
                variant: "info",
                title: "Queued notification",
                description: "Waiting for worker pickup.",
              })
            }
          >
            Info toast
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast({
                variant: "success",
                title: "Email delivered",
                description: "Captured in Mailpit inbox.",
              })
            }
          >
            Success toast
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast({
                variant: "warning",
                title: "Held by quiet hours",
                description: "Scheduled for 07:00 local time.",
              })
            }
          >
            Warning toast
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() =>
              toast({
                variant: "error",
                title: "Delivery failed",
                description: "Persistent error toast until manually dismissed.",
              })
            }
          >
            Error toast
          </Button>
        </CardFooter>
      </Card>

      {/* Overlays */}
      <Card>
        <CardHeader>
          <CardTitle>Overlays (Radix Dialog, Drawer, DropdownMenu)</CardTitle>
          <CardDescription>
            Keyboard focus trapping, Escape dismissal, and focus restoration on close.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="primary">Open dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Send test notification</DialogTitle>
                <DialogDescription>
                  Radix Dialog traps keyboard focus and restores it to the trigger when closed.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="primary">Confirm</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Button variant="secondary" onClick={() => setLeftDrawerOpen(true)}>
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
            <span>Left drawer</span>
          </Button>
          <Drawer
            open={leftDrawerOpen}
            onOpenChange={setLeftDrawerOpen}
            side="left"
            title="Left slide-over drawer"
            description="Used for mobile navigation below 1024px."
          >
            <p className="text-sm text-ink-muted">
              Press Escape or click Close to dismiss this left-side panel.
            </p>
          </Drawer>

          <Button variant="secondary" onClick={() => setRightDrawerOpen(true)}>
            <PanelRight className="h-4 w-4" aria-hidden="true" />
            <span>Right drawer</span>
          </Button>
          <Drawer
            open={rightDrawerOpen}
            onOpenChange={setRightDrawerOpen}
            side="right"
            title="Delivery detail inspector"
            description="Used for delivery attempt timelines and metadata payloads."
          >
            <div className="flex flex-col gap-3">
              <DeliveryStatusBadge status="sent" />
              <p className="text-sm text-ink-muted">
                Right-side drawers keep the delivery log table visible in context while inspecting a
                single record.
              </p>
            </div>
          </Drawer>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary">
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Actions menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Delivery actions</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() =>
                  toast({
                    variant: "info",
                    title: "Retry queued",
                    description: "Simulated action.",
                  })
                }
              >
                <Sparkles className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                <span>Requeue delivery</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardContent>
      </Card>

      {/* DataTable & Skeleton */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>DataTable & Skeleton</CardTitle>
              <CardDescription>
                Toggle between populated, loading skeleton, and empty states.
              </CardDescription>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={tableState === "populated" ? "primary" : "secondary"}
                onClick={() => setTableState("populated")}
              >
                Populated
              </Button>
              <Button
                size="sm"
                variant={tableState === "loading" ? "primary" : "secondary"}
                onClick={() => setTableState("loading")}
              >
                Loading
              </Button>
              <Button
                size="sm"
                variant={tableState === "empty" ? "primary" : "secondary"}
                onClick={() => setTableState("empty")}
              >
                Empty
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <DataTable
            caption="Sample delivery records"
            columns={TABLE_COLUMNS}
            data={tableState === "empty" ? [] : SAMPLE_ROWS}
            getRowKey={(row) => row.id}
            isLoading={tableState === "loading"}
            emptyState={
              <EmptyState
                icon={Inbox}
                title="No matching deliveries"
                description="Adjust your status or channel filters to inspect historical notifications."
              />
            }
          />
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
