import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { AuthLayout } from "./components/layout/AuthLayout";
import { ErrorBoundary } from "./components/layout/ErrorBoundary";
import { Alert } from "./components/ui/Alert";
import { Button } from "./components/ui/Button";
import { Skeleton } from "./components/ui/Skeleton";
import { ToastProvider } from "./components/ui/Toast";
import { ApiHealthProvider } from "./context/ApiHealthProvider";
import { AuthShellProvider, type AuthShellState, useAuthShell } from "./context/AuthShellContext";
import { ThemeProvider } from "./context/ThemeProvider";
import { DesignSystemPage } from "./pages/DesignSystemPage";
import { LoginPage } from "./pages/LoginPage";
import { LogsPage } from "./pages/LogsPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OverviewPage } from "./pages/OverviewPage";
import { PreferencesPage } from "./pages/PreferencesPage";
import { TopicsPage } from "./pages/TopicsPage";
import { UsersPage } from "./pages/UsersPage";

export interface AppProvidersProps {
  children: ReactNode;
  authState?: AuthShellState;
  healthPollIntervalMs?: number;
}

export function AppProviders({ children, authState, healthPollIntervalMs }: AppProvidersProps) {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthShellProvider value={authState}>
            <ApiHealthProvider pollIntervalMs={healthPollIntervalMs}>{children}</ApiHealthProvider>
          </AuthShellProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

function AuthLoadingScreen() {
  return (
    <div
      role="status"
      aria-label="Restoring session"
      className="flex min-h-screen items-center justify-center bg-canvas p-6"
    >
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-lg border border-border bg-surface p-6 shadow-sm">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}

function RequireAuth() {
  const { isAuthenticated, isLoading, authError, retryHydration, logout } = useAuthShell();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-md">
          <Alert
            variant="error"
            title="Could not verify your session"
            description={authError}
            action={
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void retryHydration?.();
                  }}
                >
                  Retry
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    logout?.();
                  }}
                >
                  Sign out
                </Button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

function RequireAdmin() {
  const { role } = useAuthShell();
  if (role !== "admin") {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

function PublicOnlyRoute() {
  const { isAuthenticated, isLoading } = useAuthShell();
  if (isLoading) {
    return <AuthLoadingScreen />;
  }
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>
      </Route>

      {import.meta.env.DEV && (
        <Route element={<AppShell />}>
          <Route path="/design" element={<DesignSystemPage />} />
        </Route>
      )}

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/topics" element={<TopicsPage />} />
          <Route path="/logs" element={<LogsPage />} />
          <Route path="/preferences" element={<PreferencesPage />} />
          <Route element={<RequireAdmin />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </BrowserRouter>
  );
}
