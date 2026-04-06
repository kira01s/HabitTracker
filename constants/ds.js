// ─── Colors
export const C = {
  // Brand
  primary: "#7C3AED",
  primaryLight: "#A78BFA",
  primarySurface: "#EDE9FE",
  primaryBorder: "#DDD6FE",

  // Semantic
  success: "#10B981",
  successLight: "#D1FAE5",
  successBorder: "#BBF7D0",
  successDark: "#059669",

  warning: "#D97706",
  warningLight: "#FEF3C7",
  warningBorder: "#FCD34D",

  error: "#DC2626",
  errorLight: "#FEF2F2",
  errorBorder: "#FECACA",

  // Neutrals
  textPrimary: "#1F2937",
  textBody: "#374151",
  textSecondary: "#6B7280",
  textMuted: "#9CA3AF",
  textDisabled: "#D1D5DB",

  // Surfaces
  white: "#FFFFFF",
  surface: "#F9FAFB",
  surfaceAlt: "#F3F4F6",
  border: "#E5E7EB",
  borderLight: "#F3F4F6",
};

// ─── Typography ─────────
export const T = {
  // Section / card headings
  sectionTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: C.textPrimary,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: C.textPrimary,
  },

  // Body text
  body: {
    fontSize: 13,
    fontWeight: "400",
    color: C.textBody,
  },
  bodySmall: {
    fontSize: 12,
    fontWeight: "400",
    color: C.textSecondary,
  },
  caption: {
    fontSize: 11,
    fontWeight: "500",
    color: C.textMuted,
  },
  label: {
    fontSize: 10,
    fontWeight: "700",
    color: C.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  // Stats
  statNumber: {
    fontSize: 22,
    fontWeight: "800",
    color: C.primary,
    textAlign: "center",
  },
  statNumberLarge: {
    fontSize: 28,
    fontWeight: "800",
    color: C.primary,
    textAlign: "center",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: C.textMuted,
    textAlign: "center",
  },
};

// ─── Spacing ─────────────────────────────────────────────────
export const S = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

// ─── Border Radius ───────────────────────────────────────────
export const R = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 22,
  full: 99,
};

// ─── Shadows ─────────────────────────────────────────────────
export const shadow = {
  // Subtle card shadow (App Store style)
  card: {
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cardStrong: {
    shadowColor: "#6D28D9",
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  // Warm shadow for streak / challenge cards
  warm: {
    shadowColor: "#FCD34D",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
};

// ─── Card base style ─────────────────────────────────────────
export const cardBase = {
  backgroundColor: C.white,
  borderRadius: R.xl,
  paddingTop: S.lg,
  paddingHorizontal: S.lg,
  paddingBottom: S.md,
  ...shadow.card,
};
