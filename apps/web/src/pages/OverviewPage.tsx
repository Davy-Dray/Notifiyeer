import type { DeliveryDto, NotificationPriority, UserDto } from "@notifyeer/shared";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  RefreshCw,
  Send,
  Server,
  XOctagon,
} from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { DeliveryDetailDrawer } from "../components/domain/DeliveryDetailDrawer";
import { createDeliveryTableColumns } from "../components/domain/delivery-table-columns";
import { RoleBadge } from "../components/domain/RoleBadge";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button, buttonVariants } from "../components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/Card";
import { DataTable } from "../components/ui/DataTable";
import { EmptyState } from "../components/ui/EmptyState";
import { Input } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { Textarea } from "../components/ui/Textarea";
import { useToast } from "../components/ui/Toast";
import { useApiHealth } from "../context/ApiHealthProvider";
import { useAuthShell } from "../context/AuthShellContext";
import {
  listDeliveriesRequest,
  listUsersRequest,
  sendDirectNotificationRequest,
} from "../lib/api-client";

const PRIORITY_OPTIONS: ReadonlyArray<{ value: NotificationPriority; label: string }> = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

function formatTimestamp(isoString: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "medium",
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function OverviewPage() {
  const { status, health, error, isRefreshing, refresh } = useApiHealth();
  const { role } = useAuthShell();
  const { toast } = useToast();
  const isAdmin = role === "admin";

  // Quick Send state (admin only)
  const [users, setUsers] = useState<UserDto[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [recipientUserId, setRecipientUserId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<NotificationPriority>("normal");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Recent deliveries state
  const [deliveries, setDeliveries] = useState<DeliveryDto[]>([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(true);
  const [deliveriesError, setDeliveriesError] = useState<string | null>(null);
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(null);
  const followUpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadDeliveries = useCallback(async (signal?: AbortSignal) => {
    setDeliveriesLoading(true);
    setDeliveriesError(null);
    try {
      const response = await listDeliveriesRequest({ limit: 10 }, signal);
      setDeliveries(response.data);
    } catch (err) {
      if (signal?.aborted) return;
      setDeliveriesError(err instanceof Error ? err.message : "Failed to load recent deliveries");
    } finally {
      if (!signal?.aborted) {
        setDeliveriesLoading(false);
      }
    }
  }, []);

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      if (!isAdmin) return;
      setUsersLoading(true);
      setUsersError(null);
      try {
        const response = await listUsersRequest(100, signal);
        setUsers(response.data);
        setRecipientUserId((current) => {
          if (current) return current;
          const firstUser = response.data[0];
          return firstUser ? firstUser.id : "";
        });
      } catch (err) {
        if (signal?.aborted) return;
        setUsersError(err instanceof Error ? err.message : "Failed to load recipients");
      } finally {
        if (!signal?.aborted) {
          setUsersLoading(false);
        }
      }
    },
    [isAdmin],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDeliveries(controller.signal);
    if (isAdmin) {
      void loadUsers(controller.signal);
    }
    return () => {
      controller.abort();
      if (followUpTimerRef.current) {
        clearTimeout(followUpTimerRef.current);
      }
    };
  }, [isAdmin, loadDeliveries, loadUsers]);

  const recipientOptions = useMemo(
    () =>
      users.map((u) => ({
        value: u.id,
        label: `${u.displayName} (${u.email})`,
      })),
    [users],
  );

  const deliveryColumns = useMemo(
    () => createDeliveryTableColumns((id) => setSelectedDeliveryId(id)),
    [],
  );

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!recipientUserId) {
      setSendError("Select a recipient before sending.");
      return;
    }

    setSendError(null);
    setIsSending(true);
    try {
      const response = await sendDirectNotificationRequest({
        recipientUserId,
        title,
        body,
        priority,
      });

      const count = response.deliveries.length;
      toast({
        variant: "success",
        title: "Notification queued",
        description: `Queued ${count} ${count === 1 ? "delivery" : "deliveries"} for dispatch.`,
      });

      setTitle("");
      setBody("");
      setPriority("normal");

      void loadDeliveries();
      if (followUpTimerRef.current) {
        clearTimeout(followUpTimerRef.current);
      }
      followUpTimerRef.current = setTimeout(() => {
        void loadDeliveries();
      }, 500);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Failed to send notification");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Overview</h1>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            Monitor Notifyeer stack readiness, send direct notifications, and inspect recent
            deliveries.
          </p>
        </div>
        <Button
          variant="secondary"
          size="md"
          loading={isRefreshing}
          onClick={() => {
            void refresh();
            void loadDeliveries();
          }}
        >
          {!isRefreshing && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
          <span>Refresh status</span>
        </Button>
      </div>

      <section aria-labelledby="stack-readiness-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="stack-readiness-heading" className="text-lg font-semibold text-ink">
            Stack readiness
          </h2>
          {health && (
            <span className="font-mono text-xs text-ink-muted">
              Last checked:{" "}
              <time dateTime={health.timestamp}>{formatTimestamp(health.timestamp)}</time>
            </span>
          )}
        </div>

        {status === "checking" && (
          <div
            role="status"
            aria-label="Loading stack readiness"
            className="grid gap-4 sm:grid-cols-3"
          >
            <Card>
              <CardHeader>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-36" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-6 w-20 rounded-full" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-36" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-6 w-20 rounded-full" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-36" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-6 w-20 rounded-full" />
              </CardContent>
            </Card>
          </div>
        )}

        {status === "unreachable" && (
          <Alert
            variant="error"
            title="Unable to reach Notifyeer API"
            description={error ?? "Health check failed. Verify that the API container is running."}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void refresh();
                }}
              >
                Retry
              </Button>
            }
          />
        )}

        {health && (
          <div className="grid gap-4 sm:grid-cols-3">
            <DependencyCard
              title="HTTP API"
              subtitle={health.service}
              icon={Server}
              ok={health.status === "ok"}
              statusLabel={health.status === "ok" ? "Operational" : "Degraded"}
            />
            <DependencyCard
              title="PostgreSQL"
              subtitle="Primary relational store"
              icon={Database}
              ok={health.dependencies.postgres === "ok"}
              statusLabel={health.dependencies.postgres === "ok" ? "Connected" : "Error"}
            />
            <DependencyCard
              title="RabbitMQ"
              subtitle="Priority delivery broker"
              icon={Activity}
              ok={health.dependencies.rabbitmq === "ok"}
              statusLabel={health.dependencies.rabbitmq === "ok" ? "Connected" : "Error"}
            />
          </div>
        )}
      </section>

      {isAdmin && (
        <section aria-labelledby="direct-send-heading">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle id="direct-send-heading" className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-accent-text" aria-hidden="true" />
                  <span>Send Direct Notification</span>
                </CardTitle>
                <RoleBadge userRole="admin" />
              </div>
              <CardDescription>
                Dispatch a single user notification through RabbitMQ to the background worker.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              {usersError && (
                <Alert
                  variant="error"
                  title="Could not load recipients"
                  description={usersError}
                  action={
                    <Button variant="secondary" size="sm" onClick={() => void loadUsers()}>
                      Retry
                    </Button>
                  }
                />
              )}

              {sendError && (
                <Alert
                  variant="error"
                  title="Could not send notification"
                  description={sendError}
                />
              )}

              <form onSubmit={handleSend} className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Recipient"
                  placeholder={usersLoading ? "Loading users..." : "Select a recipient"}
                  value={recipientUserId}
                  onValueChange={setRecipientUserId}
                  options={recipientOptions}
                  disabled={usersLoading || isSending || recipientOptions.length === 0}
                  required
                />

                <Select
                  label="Priority"
                  value={priority}
                  onValueChange={(value) => setPriority(value as NotificationPriority)}
                  options={PRIORITY_OPTIONS}
                  disabled={isSending}
                />

                <div className="sm:col-span-2">
                  <Input
                    label="Title"
                    type="text"
                    placeholder="Deployment completed"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={200}
                    required
                    disabled={isSending}
                  />
                </div>

                <div className="sm:col-span-2">
                  <Textarea
                    label="Message body"
                    placeholder="Release v1.2.0 finished rolling out across all regions."
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                    rows={3}
                    maxLength={10000}
                    required
                    disabled={isSending}
                  />
                </div>

                <div className="flex justify-end sm:col-span-2">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={isSending}
                    disabled={!recipientUserId || isSending}
                  >
                    {!isSending && <Send className="h-4 w-4" aria-hidden="true" />}
                    <span>Send notification</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </section>
      )}

      <section aria-labelledby="recent-deliveries-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="recent-deliveries-heading" className="text-lg font-semibold text-ink">
              Recent deliveries
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              {isAdmin
                ? "Latest 10 deliveries across all recipients."
                : "Your latest 10 notification deliveries."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={deliveriesLoading}
              onClick={() => void loadDeliveries()}
            >
              {!deliveriesLoading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>Refresh</span>
            </Button>
            <Link to="/logs" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              <span>View all logs</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {deliveriesError && (
          <Alert
            variant="error"
            title="Unable to load recent deliveries"
            description={deliveriesError}
            action={
              <Button variant="secondary" size="sm" onClick={() => void loadDeliveries()}>
                Retry
              </Button>
            }
          />
        )}

        <DataTable
          caption="Recent notification deliveries"
          columns={deliveryColumns}
          data={deliveries}
          getRowKey={(row) => row.id}
          isLoading={deliveriesLoading && deliveries.length === 0}
          emptyState={
            <EmptyState
              icon={Activity}
              title="No deliveries yet"
              description={
                isAdmin
                  ? "Use the Send Direct Notification form above to dispatch your first notification."
                  : "Notifications sent to your account will appear here."
              }
            />
          }
        />
      </section>

      <DeliveryDetailDrawer
        deliveryId={selectedDeliveryId}
        onClose={() => setSelectedDeliveryId(null)}
      />
    </div>
  );
}

interface DependencyCardProps {
  title: string;
  subtitle: string;
  icon: typeof Server;
  ok: boolean;
  statusLabel: string;
}

function DependencyCard({ title, subtitle, icon: Icon, ok, statusLabel }: DependencyCardProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Icon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            <span>{title}</span>
          </CardTitle>
          <Badge tone={ok ? "emerald" : "red"}>
            {ok ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <XOctagon className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{statusLabel}</span>
          </Badge>
        </div>
        <CardDescription className="font-mono text-xs">{subtitle}</CardDescription>
      </CardHeader>
    </Card>
  );
}
