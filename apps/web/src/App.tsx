import type { ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { AuthLayout } from "./components/layout/AuthLayout";
import { ErrorBoundary } from "./components/layout/ErrorBoundary";
import { ToastProvider } from "./components/ui/Toast";
import { ApiHealthProvider } from "./context/ApiHealthProvider";
import { AuthShellProvider, type AuthShellState } from "./context/AuthShellContext";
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
        <AuthShellProvider value={authState}>
          <ApiHealthProvider pollIntervalMs={healthPollIntervalMs}>
            <ToastProvider>{children}</ToastProvider>
          </ApiHealthProvider>
        </AuthShellProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<AppShell />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/topics" element={<TopicsPage />} />
        <Route path="/logs" element={<LogsPage />} />
        <Route path="/preferences" element={<PreferencesPage />} />
        <Route path="/users" element={<UsersPage />} />
        {import.meta.env.DEV && <Route path="/design" element={<DesignSystemPage />} />}
        <Route path="*" element={<NotFoundPage />} />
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
