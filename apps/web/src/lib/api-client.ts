import {
  type ApiErrorCode,
  ApiErrorResponseSchema,
  type AuthResponse,
  AuthResponseSchema,
  type DeliveryDetailDto,
  DeliveryDetailDtoSchema,
  type DirectNotificationRequest,
  type DirectNotificationResponse,
  DirectNotificationResponseSchema,
  type ListDeliveriesResponse,
  ListDeliveriesResponseSchema,
  type ListDeliveryAttemptsResponse,
  ListDeliveryAttemptsResponseSchema,
  type ListUsersResponse,
  ListUsersResponseSchema,
  type LoginRequest,
  type MeResponse,
  MeResponseSchema,
  type RegisterRequest,
} from "@notifyeer/shared";

export const TOKEN_STORAGE_KEY = "notifyeer-token";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode | "NETWORK_ERROR";
  public readonly details?: unknown;

  constructor(
    status: number,
    code: ApiErrorCode | "NETWORK_ERROR",
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

const AUTH_INTERCEPTOR_EXCLUDED_PATHS = new Set(["/api/v1/auth/login", "/api/v1/auth/register"]);

interface SchemaParser<T> {
  parse(input: unknown): T;
}

interface ApiRequestOptions<T> {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  schema: SchemaParser<T>;
  skipUnauthorizedInterceptor?: boolean;
  signal?: AbortSignal;
}

async function apiRequest<T>(path: string, options: ApiRequestOptions<T>): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (err) {
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      err instanceof Error ? err.message : "Network request failed",
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      !options.skipUnauthorizedInterceptor &&
      !AUTH_INTERCEPTOR_EXCLUDED_PATHS.has(path) &&
      token
    ) {
      unauthorizedHandler?.();
    }

    const parsedError = ApiErrorResponseSchema.safeParse(payload);
    if (parsedError.success) {
      throw new ApiClientError(
        response.status,
        parsedError.data.error.code,
        parsedError.data.error.message,
        parsedError.data.error.details,
      );
    }

    throw new ApiClientError(
      response.status,
      "INTERNAL_ERROR",
      `Request failed with status ${response.status}`,
    );
  }

  return options.schema.parse(payload);
}

export function loginRequest(body: LoginRequest): Promise<AuthResponse> {
  return apiRequest("/api/v1/auth/login", {
    method: "POST",
    body,
    schema: AuthResponseSchema,
    skipUnauthorizedInterceptor: true,
  });
}

export function registerRequest(body: RegisterRequest): Promise<AuthResponse> {
  return apiRequest("/api/v1/auth/register", {
    method: "POST",
    body,
    schema: AuthResponseSchema,
    skipUnauthorizedInterceptor: true,
  });
}

export function getMeRequest(signal?: AbortSignal): Promise<MeResponse> {
  return apiRequest("/api/v1/auth/me", {
    schema: MeResponseSchema,
    skipUnauthorizedInterceptor: true,
    signal,
  });
}

export function listUsersRequest(limit = 100, signal?: AbortSignal): Promise<ListUsersResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  return apiRequest(`/api/v1/users?${params.toString()}`, {
    schema: ListUsersResponseSchema,
    signal,
  });
}

export function sendDirectNotificationRequest(
  body: DirectNotificationRequest,
): Promise<DirectNotificationResponse> {
  return apiRequest("/api/v1/notifications/direct", {
    method: "POST",
    body,
    schema: DirectNotificationResponseSchema,
  });
}

export function listDeliveriesRequest(
  params?: { cursor?: string; limit?: number },
  signal?: AbortSignal,
): Promise<ListDeliveriesResponse> {
  const search = new URLSearchParams();
  if (params?.limit !== undefined) {
    search.set("limit", String(params.limit));
  }
  if (params?.cursor) {
    search.set("cursor", params.cursor);
  }
  const query = search.toString();
  return apiRequest(`/api/v1/deliveries${query ? `?${query}` : ""}`, {
    schema: ListDeliveriesResponseSchema,
    signal,
  });
}

export function getDeliveryDetailRequest(
  id: string,
  signal?: AbortSignal,
): Promise<DeliveryDetailDto> {
  return apiRequest(`/api/v1/deliveries/${encodeURIComponent(id)}`, {
    schema: DeliveryDetailDtoSchema,
    signal,
  });
}

export function listDeliveryAttemptsRequest(
  id: string,
  signal?: AbortSignal,
): Promise<ListDeliveryAttemptsResponse> {
  return apiRequest(`/api/v1/deliveries/${encodeURIComponent(id)}/attempts`, {
    schema: ListDeliveryAttemptsResponseSchema,
    signal,
  });
}
