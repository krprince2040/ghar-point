// Central design tokens for Ghar Point — Emerald "iOS-Native Clean" theme.
// Values mirror /app/design_guidelines.json (light palette).

export const COLORS = {
  surface: "#FFFFFF",
  onSurface: "#1A231F",
  surfaceSecondary: "#F5F8F6",
  onSurfaceSecondary: "#3C4A42",
  surfaceTertiary: "#E9EFEA",
  onSurfaceTertiary: "#2D3832",
  surfaceInverse: "#111714",
  onSurfaceInverse: "#F5F8F6",

  brand: "#147D55",
  brandPrimary: "#147D55",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#E6F4ED",
  onBrandSecondary: "#0E5E3F",
  brandTertiary: "#CFE8DC",
  onBrandTertiary: "#0B4A31",

  success: "#147D55",
  onSuccess: "#FFFFFF",
  warning: "#D97706",
  onWarning: "#FFFFFF",
  error: "#DC2626",
  onError: "#FFFFFF",
  info: "#0F766E",
  onInfo: "#FFFFFF",

  border: "#E1E8E4",
  borderStrong: "#B0C2B8",
  divider: "#EBF0EC",

  muted: "#6B7C72",
  whatsapp: "#25D366",
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const RADIUS = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
};

export const FONTS = {
  regular: "PlusJakartaSans-400",
  medium: "PlusJakartaSans-500",
  semibold: "PlusJakartaSans-600",
  bold: "PlusJakartaSans-700",
  extrabold: "PlusJakartaSans-800",
};

export const FONT_SIZES = {
  sm: 12,
  base: 14,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 30,
};

export const SHADOW = {
  card: {
    shadowColor: "#0B4A31",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  soft: {
    shadowColor: "#0B4A31",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
};

export const STATUS_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  AVAILABLE: { bg: COLORS.success, fg: COLORS.onSuccess, label: "Available" },
  SOLD: { bg: COLORS.error, fg: COLORS.onError, label: "Sold" },
  RENTED: { bg: COLORS.warning, fg: COLORS.onWarning, label: "Rented" },
  INACTIVE: { bg: COLORS.surfaceTertiary, fg: COLORS.onSurfaceTertiary, label: "Inactive" },
};
