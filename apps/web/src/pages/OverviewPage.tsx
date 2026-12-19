import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  SlidersHorizontal,
  Users,
  XOctagon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { RoleBadge } from "../components/domain/RoleBadge";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/Card";
import { Skeleton } from "../components/ui/Skeleton";
import { useApiHealth } from "../context/ApiHealthProvider";
import { useAuthShell } from "../context/AuthShellContext";
import { cn } from "../lib/cn";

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

const SECTION_LINKS = [
  {
    to: "/topics",
    title: "Topics",
    description: "Manage subject subscriptions and broadcast fanout rules.",
    icon: BellRing,
    slice: "Slice 2",
  },
  {
    to: "/logs",
    title: "Delivery Logs",
    description: "Inspect delivery states, retry attempts, and live SSE updates.",
    icon: Activity,
    slice: "Slices 1, 6 & 7",
  },
  {
    to: "/preferences",
    title: "Preferences",
    description: "Configure preferred channels and quiet hours with urgent bypass.",
    icon: SlidersHorizontal,
    slice: "Slices 4 & 5",
  },
  {
    to: "/users",
    title: "Users",
    description: "Review console accounts, roles, and notification recipients.",
    icon: Users,
    slice: "Slice 1",
    adminOnly: true,
  },
] as const;

export function OverviewPage() {
  const { status, health, error, isRefreshing, refresh } = useApiHealth();
  const { isPreviewMode } = useAuthShell();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Overview</h1>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            Monitor Notifyeer stack readiness and navigate across notification services.
          </p>
        </div>
        <Button
          variant="secondary"
          size="md"
          loading={isRefreshing}
          onClick={() => {
            void refresh();
          }}
        >
          {!isRefreshing && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
          <span>Refresh status</span>
        </Button>
      </div>

      {isPreviewMode && (
        <Alert
          variant="info"
          title="Foundation preview mode active"
          description="You are browsing the companion console as a local preview admin. Direct notification sending and JWT authentication will connect in Slice 1."
        />
      )}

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

      <section aria-labelledby="console-sections-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="console-sections-heading" className="text-lg font-semibold text-ink">
            Console sections
          </h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            Jump directly to any workspace area. Each section connects to live APIs in its vertical
            slice.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {SECTION_LINKS.map((section) => {
            const Icon = section.icon;
            return (
              <Link
                key={section.to}
                to={section.to}
                className={cn(
                  "group block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                )}
              >
                <Card className="h-full transition-colors group-hover:border-border-strong group-hover:bg-surface-subtle/40">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2">
                        <Icon className="h-4 w-4 text-accent-text" aria-hidden="true" />
                        <CardTitle>{section.title}</CardTitle>
                      </span>
                      <div className="flex items-center gap-2">
                        {"adminOnly" in section && section.adminOnly && (
                          <RoleBadge userRole="admin" />
                        )}
                        <Badge tone="slate">{section.slice}</Badge>
                      </div>
                    </div>
                    <CardDescription>{section.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-text">
                      <span>Open {section.title.toLowerCase()}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>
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
