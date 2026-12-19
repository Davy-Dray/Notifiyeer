import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BrandMark } from "../components/layout/BrandMark";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { useAuthShell } from "../context/AuthShellContext";
import { cn } from "../lib/cn";

type AuthTab = "login" | "register";

export function LoginPage() {
  const { login, register } = useAuthShell();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AuthTab>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchTab = (tab: AuthTab) => {
    setActiveTab(tab);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (activeTab === "login") {
        await login?.({ email, password });
      } else {
        await register?.({ email, password, displayName });
      }
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="gap-3">
        <BrandMark />
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            {activeTab === "login" ? "Sign in to Notifyeer" : "Create your Notifyeer account"}
          </h1>
          <CardDescription className="mt-1">
            {activeTab === "login"
              ? "Authenticate to send notifications, manage subscriptions, and inspect delivery logs."
              : "Register a member account with default email delivery enabled."}
          </CardDescription>
        </div>

        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-2 rounded-md border border-border bg-surface-subtle p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "login"}
            onClick={() => switchTab("login")}
            className={cn(
              "cursor-pointer rounded-sm px-3 py-1.5 text-xs font-medium transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              activeTab === "login"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink",
            )}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "register"}
            onClick={() => switchTab("register")}
            className={cn(
              "cursor-pointer rounded-sm px-3 py-1.5 text-xs font-medium transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              activeTab === "register"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink",
            )}
          >
            Register
          </button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {error && <Alert variant="error" title="Authentication error" description={error} />}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {activeTab === "register" && (
            <Input
              label="Display name"
              type="text"
              placeholder="Jane Doe"
              autoComplete="name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              required
              disabled={isSubmitting}
            />
          )}

          <Input
            label="Email address"
            type="email"
            placeholder="admin@notifyeer.local"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={isSubmitting}
          />

          <Input
            label="Password"
            type="password"
            placeholder="••••••••••••"
            autoComplete={activeTab === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint={activeTab === "register" ? "At least 8 characters" : undefined}
            required
            minLength={activeTab === "register" ? 8 : 1}
            disabled={isSubmitting}
          />

          <Button type="submit" variant="primary" loading={isSubmitting} className="w-full">
            {activeTab === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex-col items-start gap-1 text-xs text-ink-muted">
        <p className="font-medium text-ink">Local seeded accounts</p>
        <p className="font-mono text-[0.6875rem]">
          admin@notifyeer.local / alice@notifyeer.local (Password123!)
        </p>
      </CardFooter>
    </Card>
  );
}
