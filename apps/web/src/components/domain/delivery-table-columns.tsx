import type { DeliveryDto } from "@notifyeer/shared";
import { Eye } from "lucide-react";
import { Button } from "../ui/Button";
import type { DataTableColumn } from "../ui/DataTable";
import { ChannelBadge } from "./ChannelBadge";
import { DeliveryStatusBadge } from "./DeliveryStatusBadge";
import { PriorityBadge } from "./PriorityBadge";

function formatShortTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "short",
      timeStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function createDeliveryTableColumns(
  onInspect: (deliveryId: string) => void,
): ReadonlyArray<DataTableColumn<DeliveryDto>> {
  return [
    {
      id: "status",
      header: "Status",
      cell: (row) => <DeliveryStatusBadge status={row.status} />,
    },
    {
      id: "channel",
      header: "Channel",
      cell: (row) => <ChannelBadge channel={row.channel} />,
    },
    {
      id: "recipient",
      header: "Recipient",
      cell: (row) => (
        <span className="block max-w-[220px] truncate font-mono text-xs text-ink">
          {row.recipientAddress}
        </span>
      ),
    },
    {
      id: "priority",
      header: "Priority",
      cell: (row) => <PriorityBadge priority={row.priority} />,
    },
    {
      id: "attempts",
      header: "Attempts",
      align: "right",
      cell: (row) => (
        <span className="font-mono text-xs text-ink-muted">
          {row.attemptCount}/{row.maxAttempts}
        </span>
      ),
    },
    {
      id: "created",
      header: "Created",
      cell: (row) => (
        <time
          dateTime={row.createdAt}
          className="whitespace-nowrap font-mono text-xs text-ink-muted"
        >
          {formatShortTime(row.createdAt)}
        </time>
      ),
    },
    {
      id: "actions",
      header: "Details",
      align: "right",
      cell: (row) => (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Inspect delivery ${row.id}`}
          onClick={() => onInspect(row.id)}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Inspect</span>
        </Button>
      ),
    },
  ];
}
