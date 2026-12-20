import type { DeliveryDto } from "@notifyeer/shared";
import { Activity, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DeliveryDetailDrawer } from "../components/domain/DeliveryDetailDrawer";
import { createDeliveryTableColumns } from "../components/domain/delivery-table-columns";
import { Alert } from "../components/ui/Alert";
import { Button, buttonVariants } from "../components/ui/Button";
import { Card, CardContent } from "../components/ui/Card";
import { ConnectionIndicator } from "../components/ui/ConnectionIndicator";
import { DataTable } from "../components/ui/DataTable";
import { EmptyState } from "../components/ui/EmptyState";
import { Select } from "../components/ui/Select";
import { listDeliveriesRequest } from "../lib/api-client";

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
  const [deliveries, setDeliveries] = useState<DeliveryDto[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(null);

  const loadFirstPage = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await listDeliveriesRequest({ limit: 20 }, signal);
      setDeliveries(response.data);
      setNextCursor(response.nextCursor);
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof Error ? err.message : "Failed to load delivery logs");
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    setError(null);
    try {
      const response = await listDeliveriesRequest({ cursor: nextCursor, limit: 20 });
      setDeliveries((prev) => [...prev, ...response.data]);
      setNextCursor(response.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load more delivery logs");
    } finally {
      setIsLoadingMore(false);
    }
  }, [nextCursor, isLoadingMore]);

  useEffect(() => {
    const controller = new AbortController();
    void loadFirstPage(controller.signal);
    return () => controller.abort();
  }, [loadFirstPage]);

  const columns = useMemo(() => createDeliveryTableColumns((id) => setSelectedDeliveryId(id)), []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Delivery Logs</h1>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            Inspect delivery lifecycle transitions, attempt logs, and channel outcomes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ConnectionIndicator state="offline" label="SSE standby" />
          <Button
            variant="secondary"
            size="sm"
            loading={isLoading}
            onClick={() => void loadFirstPage()}
          >
            {!isLoading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-3">
          <Select
            label="Delivery status"
            defaultValue="all"
            options={STATUS_OPTIONS}
            disabled
            hint="Interactive filtering arrives in Slice 7"
          />
          <Select label="Priority" defaultValue="all" options={PRIORITY_OPTIONS} disabled />
          <Select label="Channel" defaultValue="all" options={CHANNEL_OPTIONS} disabled />
        </CardContent>
      </Card>

      {error && (
        <Alert
          variant="error"
          title="Unable to load delivery logs"
          description={error}
          action={
            <Button variant="secondary" size="sm" onClick={() => void loadFirstPage()}>
              Retry
            </Button>
          }
        />
      )}

      <DataTable
        caption="Delivery logs"
        columns={columns}
        data={deliveries}
        getRowKey={(row) => row.id}
        isLoading={isLoading && deliveries.length === 0}
        emptyState={
          <EmptyState
            icon={Activity}
            title="No delivery logs yet"
            description="Send a direct notification from Overview to watch deliveries flow through RabbitMQ and the worker."
            action={
              <Link to="/" className={buttonVariants({ variant: "secondary" })}>
                Go to Overview
              </Link>
            }
          />
        }
      />

      {nextCursor && (
        <div className="flex justify-center">
          <Button variant="secondary" loading={isLoadingMore} onClick={() => void loadMore()}>
            Load more
          </Button>
        </div>
      )}

      <DeliveryDetailDrawer
        deliveryId={selectedDeliveryId}
        onClose={() => setSelectedDeliveryId(null)}
      />
    </div>
  );
}
