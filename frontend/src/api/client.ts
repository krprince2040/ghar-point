// Centralized API layer. Every network call in the app goes through here so
// the mock/backend and later the Spring Boot service can be swapped in one place.
// UI never calls fetch directly.

import { storage } from "@/src/utils/storage";

const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL as string;
export const API_URL = `${BASE_URL}/api`;
const TOKEN_KEY = "gp_session_token";

let inMemoryToken: string | null = null;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function setToken(token: string) {
  inMemoryToken = token;
  await storage.secureSet(TOKEN_KEY, token);
}

export async function clearToken() {
  inMemoryToken = null;
  await storage.secureRemove(TOKEN_KEY);
}

export async function getToken(): Promise<string | null> {
  if (inMemoryToken) return inMemoryToken;
  const stored = await storage.secureGet<string>(TOKEN_KEY, "");
  inMemoryToken = stored || null;
  return inMemoryToken;
}

// Resolve backend-relative image paths (/api/files/...) to absolute URLs.
export function resolveImageUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/api")) return `${BASE_URL}${url}`;
  if (url.startsWith("/")) return `${BASE_URL}${url}`;
  return url;
}

interface RequestOptions {
  method?: string;
  body?: any;
  auth?: boolean;
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.auth !== false) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method || "GET",
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "No internet connection. Please check your network and try again.");
  }

  let data: any = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }

  if (!res.ok) {
    const detail =
      (data && (data.detail || data.message)) ||
      (res.status >= 500 ? "Server error. Please try again later." : "Something went wrong.");
    throw new ApiError(res.status, typeof detail === "string" ? detail : "Request failed");
  }
  return data as T;
}

export const api = { request };
