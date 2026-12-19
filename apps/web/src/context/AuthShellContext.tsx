import type { LoginRequest, RegisterRequest, UserRole } from "@notifyeer/shared";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useToast } from "../components/ui/Toast";
import {
  ApiClientError,
  clearStoredToken,
  getMeRequest,
  getStoredToken,
  loginRequest,
  registerRequest,
  setStoredToken,
  setUnauthorizedHandler,
} from "../lib/api-client";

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
  authError?: string | null;
  login?: (input: LoginRequest) => Promise<void>;
  register?: (input: RegisterRequest) => Promise<void>;
  logout?: () => void;
  retryHydration?: () => Promise<void>;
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
  authError: null,
};

const UNAUTHENTICATED_STATE: AuthShellState = {
  user: null,
  role: null,
  isAuthenticated: false,
  isLoading: false,
  isPreviewMode: false,
  authError: null,
};

const AuthShellContext = createContext<AuthShellState>(UNAUTHENTICATED_STATE);

export interface AuthShellProviderProps {
  children: ReactNode;
  value?: AuthShellState;
}

export function AuthShellProvider({ children, value }: AuthShellProviderProps) {
  const { toast } = useToast();
  const [state, setState] = useState<AuthShellState>(() => {
    if (value) return value;
    const hasToken = Boolean(getStoredToken());
    return {
      user: null,
      role: null,
      isAuthenticated: false,
      isLoading: hasToken,
      isPreviewMode: false,
      authError: null,
    };
  });

  const hydrate = useCallback(async () => {
    if (value) return;
    const token = getStoredToken();
    if (!token) {
      setState(UNAUTHENTICATED_STATE);
      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, authError: null }));
    try {
      const { user } = await getMeRequest();
      setState({
        user: {
          id: user.id,
          displayName: user.displayName,
          email: user.email,
        },
        role: user.role,
        isAuthenticated: true,
        isLoading: false,
        isPreviewMode: false,
        authError: null,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        clearStoredToken();
        setState(UNAUTHENTICATED_STATE);
        return;
      }

      setState({
        user: null,
        role: null,
        isAuthenticated: false,
        isLoading: false,
        isPreviewMode: false,
        authError:
          err instanceof Error
            ? err.message
            : "Unable to verify your session. Check API connectivity and retry.",
      });
    }
  }, [value]);

  useEffect(() => {
    if (value) return;
    void hydrate();
  }, [value, hydrate]);

  const logout = useCallback(() => {
    clearStoredToken();
    setState(UNAUTHENTICATED_STATE);
  }, []);

  useEffect(() => {
    if (value) return;
    setUnauthorizedHandler(() => {
      clearStoredToken();
      setState(UNAUTHENTICATED_STATE);
      toast({
        variant: "warning",
        title: "Session expired",
        description: "Please sign in again to continue.",
      });
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, [value, toast]);

  const login = useCallback(async (input: LoginRequest) => {
    const response = await loginRequest(input);
    setStoredToken(response.token);
    setState({
      user: {
        id: response.user.id,
        displayName: response.user.displayName,
        email: response.user.email,
      },
      role: response.user.role,
      isAuthenticated: true,
      isLoading: false,
      isPreviewMode: false,
      authError: null,
    });
  }, []);

  const register = useCallback(async (input: RegisterRequest) => {
    const response = await registerRequest(input);
    setStoredToken(response.token);
    setState({
      user: {
        id: response.user.id,
        displayName: response.user.displayName,
        email: response.user.email,
      },
      role: response.user.role,
      isAuthenticated: true,
      isLoading: false,
      isPreviewMode: false,
      authError: null,
    });
  }, []);

  const contextValue = useMemo<AuthShellState>(() => {
    if (value) {
      return {
        ...value,
        logout: value.logout ?? logout,
        login: value.login ?? login,
        register: value.register ?? register,
        retryHydration: value.retryHydration ?? hydrate,
      };
    }

    return {
      ...state,
      login,
      register,
      logout,
      retryHydration: hydrate,
    };
  }, [value, state, login, register, logout, hydrate]);

  return <AuthShellContext.Provider value={contextValue}>{children}</AuthShellContext.Provider>;
}

export function useAuthShell(): AuthShellState {
  return useContext(AuthShellContext);
}
