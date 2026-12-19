import type { DeliveryAttemptDto, DeliveryDetailDto } from "@notifyeer/shared";
import { CheckCircle2, Clock, XOctagon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { getDeliveryDetailRequest, listDeliveryAttemptsRequest } from "../../lib/api-client";
import { Alert } from "../ui/Alert";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Drawer } from "../ui/Drawer";
import { Skeleton } from "../ui/Skeleton";
import { ChannelBadge } from "./ChannelBadge";
import { DeliveryStatusBadge } from "./DeliveryStatusBadge";
import { PriorityBadge } from "./PriorityBadge";

export interface DeliveryDetailDrawerProps {
  deliveryId: string | null;
  onClose: () => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function DeliveryDetailDrawer({ deliveryId, onClose }: DeliveryDetailDrawerProps) {
  const [detail, setDetail] = useState<DeliveryDetailDto | null>(null);
  const [attempts, setAttempts] = useState<DeliveryAttemptDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async (id: string, signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      const [detailRes, attemptsRes] = await Promise.all([
        getDeliveryDetailRequest(id, signal),
        listDeliveryAttemptsRequest(id, signal),
      ]);
      setDetail(detailRes);
      setAttempts(attemptsRes.data);
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof Error ? err.message : "Failed to load delivery details");
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!deliveryId) {
      setDetail(null);
      setAttempts([]);
      setError(null);
      return;
    }

    const controller = new AbortController();
    void loadDetail(deliveryId, controller.signal);
    return () => controller.abort();
  }, [deliveryId, loadDetail]);

  return (
    <Drawer
      open={deliveryId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      side="right"
      title="Delivery details"
      description={deliveryId ? `ID ${deliveryId}` : undefined}
      className="max-w-lg"
    >
      {isLoading && (
        <div role="status" aria-label="Loading delivery details" className="flex flex-col gap-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      )}

      {!isLoading && error && (
        <Alert
          variant="error"
          title="Could not load delivery details"
          description={error}
          action={
            deliveryId ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void loadDetail(deliveryId);
                }}
              >
                Retry
              </Button>
            ) : undefined
          }
        />
      )}

      {!isLoading && !error && detail && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <DeliveryStatusBadge status={detail.status} />
            <ChannelBadge channel={detail.channel} />
            <PriorityBadge priority={detail.priority} />
          </div>

          {detail.lastError && (
            <Alert variant="error" title="Last error" description={detail.lastError} />
          )}

          <section aria-labelledby="drawer-notification-heading" className="flex flex-col gap-2">
            <h3
              id="drawer-notification-heading"
              className="text-xs font-semibold uppercase tracking-wide text-ink-muted"
            >
              Notification
            </h3>
            <div className="rounded-md border border-border bg-canvas p-3.5">
              <p className="text-sm font-semibold text-ink">{detail.notification.title}</p>
              <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink-muted">
                {detail.notification.body}
              </p>
              {detail.notification.metadata && (
                <pre className="mt-3 overflow-x-auto rounded bg-surface-subtle p-2.5 font-mono text-xs text-ink">
                  {JSON.stringify(detail.notification.metadata, null, 2)}
                </pre>
              )}
            </div>
          </section>

          <section aria-labelledby="drawer-delivery-meta-heading" className="flex flex-col gap-2">
            <h3
              id="drawer-delivery-meta-heading"
              className="text-xs font-semibold uppercase tracking-wide text-ink-muted"
            >
              Delivery metadata
            </h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-border bg-canvas p-3.5 text-xs">
              <div>
                <dt className="text-ink-muted">Recipient address</dt>
                <dd className="mt-0.5 break-all font-mono text-ink">{detail.recipientAddress}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Attempts</dt>
                <dd className="mt-0.5 font-mono text-ink">
                  {detail.attemptCount} / {detail.maxAttempts}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Created</dt>
                <dd className="mt-0.5 text-ink">{formatDateTime(detail.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Sent</dt>
                <dd className="mt-0.5 text-ink">{formatDateTime(detail.sentAt)}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="drawer-attempts-heading" className="flex flex-col gap-2.5">
            <h3
              id="drawer-attempts-heading"
              className="text-xs font-semibold uppercase tracking-wide text-ink-muted"
            >
              Attempt history ({attempts.length})
            </h3>
            {attempts.length === 0 ? (
              <p className="rounded-md border border-border bg-canvas p-3.5 text-xs text-ink-muted">
                No delivery attempts recorded yet.
              </p>
            ) : (
              <ol className="flex flex-col gap-3">
                {attempts.map((attempt) => (
                  <li
                    key={attempt.id}
                    className="rounded-md border border-border bg-canvas p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-ink">
                          Attempt #{attempt.attemptNumber}
                        </span>
                        <Badge tone={attempt.status === "succeeded" ? "emerald" : "red"}>
                          {attempt.status === "succeeded" ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <XOctagon className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{attempt.status === "succeeded" ? "Succeeded" : "Failed"}</span>
                        </Badge>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-ink-muted">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>{attempt.durationMs !== null ? `${attempt.durationMs}ms` : "—"}</span>
                      </span>
                    </div>
                    <p className="mt-1.5 text-ink-muted">{formatDateTime(attempt.attemptedAt)}</p>
                    {attempt.errorMessage && (
                      <p className="mt-2 rounded bg-danger-subtle p-2 font-mono text-danger-ink">
                        {attempt.errorMessage}
                      </p>
                    )}
                    {attempt.providerResponse && (
                      <pre className="mt-2 overflow-x-auto rounded bg-surface-subtle p-2.5 font-mono text-[0.6875rem] text-ink">
                        {JSON.stringify(attempt.providerResponse, null, 2)}
                      </pre>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
