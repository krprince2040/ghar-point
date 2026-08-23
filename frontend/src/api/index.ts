// Typed repository methods grouped by domain. Screens import from here.

import { api } from "./client";
import {
  Property,
  PropertyFilters,
  Interest,
  AdminInterest,
  AdminStats,
  User,
} from "@/src/types";

function toQuery(filters: PropertyFilters = {}): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") params.append(k, String(v));
  });
  const s = params.toString();
  return s ? `?${s}` : "";
}

export interface AppConfig {
  whatsapp_number: string;
  property_types: string[];
  property_status: string[];
  furnishing_options: string[];
  otp_dev_mode: boolean;
}

export const PropertyApi = {
  list: (filters?: PropertyFilters) =>
    api.request<{ properties: Property[] }>(`/properties${toQuery(filters)}`, { auth: false }),
  get: (id: string) =>
    api.request<{ property: Property }>(`/properties/${id}`, { auth: false }),
  showInterest: (id: string) =>
    api.request<{ ok: boolean; message: string; interest_id: string }>(
      `/properties/${id}/interest`,
      { method: "POST" }
    ),
  create: (body: Partial<Property>) =>
    api.request<{ property: Property }>(`/properties`, { method: "POST", body }),
  update: (id: string, body: Partial<Property>) =>
    api.request<{ property: Property }>(`/properties/${id}`, { method: "PUT", body }),
  changeStatus: (id: string, status: string) =>
    api.request<{ property: Property }>(`/properties/${id}/status`, {
      method: "PATCH",
      body: { status },
    }),
  remove: (id: string) =>
    api.request<{ ok: boolean }>(`/properties/${id}`, { method: "DELETE" }),
};

export const UserApi = {
  interests: () => api.request<{ interests: Interest[] }>(`/users/me/interests`),
  updateProfile: (body: { name?: string; email?: string }) =>
    api.request<{ user: User }>(`/users/me`, { method: "PUT", body }),
};

export const AdminApi = {
  stats: () => api.request<AdminStats>(`/admin/stats`),
  interests: () => api.request<{ interests: AdminInterest[] }>(`/admin/interests`),
  properties: () => api.request<{ properties: Property[] }>(`/admin/properties`),
};

export const ConfigApi = {
  get: () => api.request<AppConfig>(`/config`, { auth: false }),
};

export const AuthApi = {
  googleSession: (session_id: string) =>
    api.request<{ session_token: string; user: User }>(`/auth/session`, {
      method: "POST",
      body: { session_id },
      auth: false,
    }),
  adminLogin: (email: string, password: string) =>
    api.request<{ session_token: string; user: User }>(`/auth/admin-login`, {
      method: "POST",
      body: { email, password },
      auth: false,
    }),
  requestOtp: (mobile: string) =>
    api.request<{ ok: boolean; message: string; dev_mode: boolean; dev_otp?: string }>(
      `/auth/request-otp`,
      { method: "POST", body: { mobile }, auth: false }
    ),
  verifyOtp: (mobile: string, otp: string) =>
    api.request<{ session_token: string; user: User }>(`/auth/verify-otp`, {
      method: "POST",
      body: { mobile, otp },
      auth: false,
    }),
  me: () => api.request<{ user: User }>(`/auth/me`),
  logout: () => api.request<{ ok: boolean }>(`/auth/logout`, { method: "POST" }),
};
