import type { UserRole } from "@notifyeer/shared";
import { createContext, type ReactNode, useContext } from "react";

export interface AuthShellUser {
  id: string;
  displayName: string;
  email: string;
}

export interface AuthShellState {
  user: AuthShellUser | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isPreviewMode: boolean;
}

export const DEFAULT_PREVIEW_AUTH_STATE: AuthShellState = {
  user: {
    id: "00000000-0000-0000-0000-000000000000",
    displayName: "Local Admin (Preview)",
    email: "admin@notifyeer.local",
  },
  role: "admin",
  isAuthenticated: true,
  isLoading: false,
  isPreviewMode: true,
};

const AuthShellContext = createContext<AuthShellState>(DEFAULT_PREVIEW_AUTH_STATE);

export interface AuthShellProviderProps {
  children: ReactNode;
  value?: AuthShellState;
}

export function AuthShellProvider({
  children,
  value = DEFAULT_PREVIEW_AUTH_STATE,
}: AuthShellProviderProps) {
  return <AuthShellContext.Provider value={value}>{children}</AuthShellContext.Provider>;
}

export function useAuthShell(): AuthShellState {
  return useContext(AuthShellContext);
}
