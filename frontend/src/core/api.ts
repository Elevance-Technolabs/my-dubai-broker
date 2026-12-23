import { getAuthToken } from "@/lib/auth-token";
import type { ApiResponse } from "@/types/types";
import { API_BASE_URL } from "./env";

export type { ApiResponse };

interface ApiOptions extends Omit<RequestInit, "headers"> {
  params?: Record<string, string | number | boolean | undefined>;
}

function statusMessage(status: number): string {
  if (status === 413) return "File is too large.";
  if (status === 401) return "Please sign in again to continue.";
  if (status === 403) return "You do not have permission to do that.";
  if (status === 404) return "We could not find what you were looking for.";
  if (status === 429) return "Too many requests, please wait a moment and try again.";
  if (status >= 500) return "Server is unavailable, please try again in a moment.";
  return "Something went wrong";
}

// ─── Short-lived GET cache (browser only) ──────────────────────
// Going back to a page you just saw shows its data at once instead of
// waiting on the API again, and identical requests made at the same moment
// (several components loading together) share one network call. Any change
// (POST/PUT/PATCH/DELETE) clears it, so your own edits always show.
const GET_CACHE_MS = 20_000;
const getCache = new Map<string, { at: number; value: ApiResponse<unknown> }>();
const inFlight = new Map<string, Promise<ApiResponse<unknown>>>();

/** Drop every cached GET (called after any change, and available to callers). */
export const clearApiCache = () => {
  getCache.clear();
  inFlight.clear();
};

export async function apiRequest<T = unknown>(endpoint: string, options: ApiOptions = {}): Promise<ApiResponse<T>> {
  const method = (options.method ?? "GET").toUpperCase();
  const cacheable = typeof window !== "undefined" && method === "GET" && !options.body;
  if (!cacheable) {
    const result = await sendRequest<T>(endpoint, options);
    if (method !== "GET" && typeof window !== "undefined") {
      clearApiCache();
      // e.g. approving a listing or answering a lead changes the sidebar counts.
      if (result.success) window.dispatchEvent(new Event("api:changed"));
    }
    return result;
  }
  const key = `${getAuthToken() ?? ""} ${endpoint} ${JSON.stringify(options.params ?? {})}`;
  const hit = getCache.get(key);
  if (hit && Date.now() - hit.at < GET_CACHE_MS) return hit.value as ApiResponse<T>;
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<ApiResponse<T>>;
  const request = sendRequest<T>(endpoint, options).then((result) => {
    inFlight.delete(key);
    if (result.success) getCache.set(key, { at: Date.now(), value: result });
    return result;
  });
  inFlight.set(key, request);
  return request;
}

const withParams = (url: string, params: ApiOptions["params"]) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null) query.append(key, String(value));
  }
  if (query.size === 0) return url;
  return `${url}${url.includes("?") ? "&" : "?"}${query}`;
};

type ErrorBody = {
  message?: string;
  /** A message, or (sign-in library errors) an object holding one. */
  error?: string | { body?: { message?: string } };
  errors?: string | { field?: unknown; message?: unknown }[];
};

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object";

const parseJson = (raw: string): unknown => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/** The first message of each field from a 400 validation response. */
const fieldErrorsOf = ({ errors }: ErrorBody) => {
  if (!Array.isArray(errors)) return undefined;
  const byField: Record<string, string> = {};
  for (const { field, message } of errors.filter(isObject)) {
    if (typeof field === "string" && typeof message === "string") byField[field] ??= message;
  }
  return Object.keys(byField).length ? byField : undefined;
};

const errorMessageOf = ({ message, error, errors }: ErrorBody, status: number) => {
  if (typeof error === "string" && error) return error;
  if (isObject(error) && error.body?.message) return error.body.message;
  return message || (typeof errors === "string" && errors) || statusMessage(status);
};

async function sendRequest<T>(endpoint: string, { params, ...options }: ApiOptions): Promise<ApiResponse<T>> {
  try {
    // Cross-site deploys can't rely on the session cookie — see lib/auth-token.ts.
    const token = getAuthToken();
    const response = await fetch(withParams(`${API_BASE_URL}${endpoint}`, params), {
      credentials: "include",
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    // Read as text first: gateways (Render cold start, proxies) answer with
    // HTML or an empty body, which would make response.json() throw
    // "Unexpected token <".
    const body = parseJson(await response.text());

    if (!response.ok) {
      const errorBody: ErrorBody = isObject(body) ? body : {};
      return {
        success: false,
        status: response.status,
        error: errorMessageOf(errorBody, response.status),
        fieldErrors: fieldErrorsOf(errorBody),
      };
    }

    if (!isObject(body)) return { success: true, data: undefined };
    return { success: true, data: (body.data !== undefined ? body.data : body) as T };
  } catch (error) {
    // fetch() rejects with a bare TypeError ("Failed to fetch") when the
    // server is down or unreachable.
    if (error instanceof TypeError) {
      return { success: false, error: "Server is unavailable, please try again in a moment." };
    }
    return { success: false, error: error instanceof Error ? error.message : "Network error" };
  }
}
