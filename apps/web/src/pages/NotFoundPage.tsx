import { FileQuestion } from "lucide-react";
import { Link } from "react-router-dom";
import { buttonVariants } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";

export function NotFoundPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={FileQuestion}
        title="404 — Page not found"
        description="The route you requested does not exist in the Notifyeer companion console."
        action={
          <Link to="/" className={buttonVariants({ variant: "primary" })}>
            Back to Overview
          </Link>
        }
      />
    </div>
  );
}
