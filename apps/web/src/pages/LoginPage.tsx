import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "../components/layout/BrandMark";
import { Alert } from "../components/ui/Alert";
import { Button, buttonVariants } from "../components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/Card";
import { Input } from "../components/ui/Input";

export function LoginPage() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader className="gap-3">
        <BrandMark />
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Sign in to Notifyeer</h1>
          <CardDescription className="mt-1">
            Authenticate to send notifications, manage subscriptions, and inspect delivery logs.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <Alert
          variant="info"
          title="Preview mode active"
          description="JWT authentication connects in Slice 1. You can explore the console right now using the local preview admin session."
        />

        <form
          onSubmit={(event) => {
            event.preventDefault();
          }}
          className="flex flex-col gap-4"
        >
          <Input
            label="Email address"
            type="email"
            placeholder="admin@notifyeer.local"
            autoComplete="email"
            disabled
          />
          <Input
            label="Password"
            type="password"
            placeholder="••••••••••••"
            autoComplete="current-password"
            disabled
          />
          <Button type="submit" variant="primary" disabled className="w-full">
            Sign in (available in Slice 1)
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-between">
        <CardTitle className="text-xs font-normal text-ink-muted">
          No credentials required yet
        </CardTitle>
        <Link to="/" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          <span>Continue in preview</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardFooter>
    </Card>
  );
}
