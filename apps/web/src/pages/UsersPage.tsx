import { Users } from "lucide-react";
import { Link } from "react-router-dom";
import { RoleBadge } from "../components/domain/RoleBadge";
import { Badge } from "../components/ui/Badge";
import { buttonVariants } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";

export function UsersPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Users</h1>
            <RoleBadge userRole="admin" />
          </div>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            Manage console members, administrator roles, and notification recipient accounts.
          </p>
        </div>
        <Badge tone="slate">Planned · Slice 1</Badge>
      </div>

      <EmptyState
        icon={Users}
        title="User directory connects in Slice 1"
        description="This admin section will list seeded and registered Notifyeer accounts, display assigned roles, and let you select recipients for direct notifications."
        meta={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <RoleBadge userRole="admin" />
            <RoleBadge userRole="member" />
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
