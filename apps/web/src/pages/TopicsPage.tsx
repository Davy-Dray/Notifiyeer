import { BellRing } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { buttonVariants } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";

export function TopicsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Topics</h1>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            Create notification subjects, manage user subscriptions, and publish broadcast messages.
          </p>
        </div>
        <Badge tone="slate">Planned · Slice 2</Badge>
      </div>

      <EmptyState
        icon={BellRing}
        title="Subject subscriptions arrive in Slice 2"
        description="Once Slice 2 connects the subjects API, you will be able to register kebab-case topic slugs, subscribe or unsubscribe users, and broadcast a single notification that fans out to every subscriber."
        meta={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge tone="indigo">billing-alerts</Badge>
            <Badge tone="teal">system-incidents</Badge>
            <Badge tone="violet">product-updates</Badge>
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
