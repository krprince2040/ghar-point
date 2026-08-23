// Shared domain models / DTOs — mirror the backend contract so the whole app
// speaks one language and the mock/real API swap is transparent.

export type PropertyType = "PG" | "FLAT" | "LAND" | "LAND_HOUSE";
export type PropertyStatus = "AVAILABLE" | "SOLD" | "RENTED" | "INACTIVE";
export type Furnishing = "FURNISHED" | "SEMI_FURNISHED" | "UNFURNISHED";

export const PROPERTY_TYPE_LABEL: Record<PropertyType, string> = {
  PG: "PG",
  FLAT: "Flat",
  LAND: "Land",
  LAND_HOUSE: "Land + House",
};

export const FURNISHING_LABEL: Record<Furnishing, string> = {
  FURNISHED: "Furnished",
  SEMI_FURNISHED: "Semi Furnished",
  UNFURNISHED: "Unfurnished",
};

export interface User {
  user_id: string;
  name: string | null;
  email: string | null;
  mobile: string | null;
  picture: string | null;
  login_method: "google" | "mobile" | "admin" | null;
  role: "user" | "admin";
  created_at: string | null;
}

export interface Property {
  property_id: string;
  title: string;
  type: PropertyType;
  description: string;
  price: number;
  location: string;
  address: string;
  city: string;
  locality: string;
  pincode: string;
  latitude?: number | null;
  longitude?: number | null;
  bhk?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  area?: number | null;
  furnishing?: Furnishing | null;
  floor?: number | null;
  total_floors?: number | null;
  parking?: boolean | null;
  property_age?: string | null;
  images: string[];
  cover_image?: string | null;
  status: PropertyStatus;
  featured: boolean;
  owner_name?: string | null;
  owner_phone?: string | null;
  owner_verified?: boolean;
  created_at?: string | null;
}

export interface Interest {
  interest_id: string;
  status: string;
  created_at: string;
  property: Property;
}

export interface AdminInterest {
  interest_id: string;
  status: string;
  created_at: string;
  user_name: string | null;
  user_email: string | null;
  user_phone: string | null;
  property_title: string | null;
  property_id: string;
}

export interface AdminStats {
  total_properties: number;
  available: number;
  sold: number;
  rented: number;
  inactive: number;
  total_users: number;
  total_interests: number;
}

export interface PropertyFilters {
  q?: string;
  type?: PropertyType;
  city?: string;
  locality?: string;
  pincode?: string;
  min_price?: number;
  max_price?: number;
  bhk?: number;
  furnishing?: Furnishing;
  min_area?: number;
  status?: PropertyStatus;
  featured?: boolean;
}
