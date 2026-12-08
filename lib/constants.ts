export const ROLES = ["owner", "editor", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const PHASES = [
  "Planning",
  "Foundation",
  "Structure",
  "Roofing",
  "Plumbing",
  "Electrical",
  "Finishing",
  "Interior",
  "Exterior",
] as const;
export type Phase = (typeof PHASES)[number];

export const PAYMENT_MODES = ["cash", "upi", "bank", "cheque", "card"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];
export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  cash: "Cash",
  upi: "UPI",
  bank: "Bank transfer",
  cheque: "Cheque",
  card: "Card",
};

export const EXPENSE_STATUSES = ["paid", "pending", "partial"] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];
export const STATUS_LABELS: Record<ExpenseStatus, string> = {
  paid: "Paid",
  pending: "Pending",
  partial: "Partially paid",
};

export const VENDOR_TYPES = ["material", "contractor", "labour", "service", "other"] as const;
export type VendorType = (typeof VENDOR_TYPES)[number];
export const VENDOR_TYPE_LABELS: Record<VendorType, string> = {
  material: "Material supplier",
  contractor: "Contractor",
  labour: "Labour head",
  service: "Service / Professional",
  other: "Other",
};

export const UNITS = ["bags", "kg", "tonne", "cft", "sqft", "nos", "trips", "days", "litre", "m", "brass"] as const;

/** Default categories seeded once; each project can add its own. Colours are distinct on light and dark. */
export const DEFAULT_CATEGORIES: { name: string; icon: string; color: string }[] = [
  { name: "Land & Registration", icon: "landmark", color: "#7c3aed" },
  { name: "Approvals & Permits", icon: "file-check", color: "#6366f1" },
  { name: "Architect / Engineer", icon: "ruler", color: "#0ea5e9" },
  { name: "Contractor", icon: "hard-hat", color: "#f59e0b" },
  { name: "Labour", icon: "users", color: "#ea580c" },
  { name: "Cement", icon: "package", color: "#78716c" },
  { name: "Steel / TMT", icon: "columns", color: "#475569" },
  { name: "Sand & Aggregate", icon: "mountain", color: "#ca8a04" },
  { name: "Bricks / Blocks", icon: "brick-wall", color: "#b91c1c" },
  { name: "Plumbing", icon: "droplets", color: "#0284c7" },
  { name: "Electrical", icon: "zap", color: "#eab308" },
  { name: "Tiles & Flooring", icon: "grid-3x3", color: "#14b8a6" },
  { name: "Doors & Windows", icon: "door-open", color: "#92400e" },
  { name: "Paint", icon: "paintbrush", color: "#db2777" },
  { name: "Kitchen", icon: "utensils", color: "#16a34a" },
  { name: "Bathroom fittings", icon: "bath", color: "#06b6d4" },
  { name: "Furniture / Interior", icon: "sofa", color: "#a855f7" },
  { name: "Transport", icon: "truck", color: "#64748b" },
  { name: "Water & Electricity connection", icon: "plug", color: "#2563eb" },
  { name: "Miscellaneous", icon: "circle-ellipsis", color: "#9ca3af" },
];

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];

/* ---------- Income (money received) ---------- */

export const SOURCE_TYPES = ["loan", "person", "own", "other"] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];
export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  loan: "Bank / housing loan",
  person: "Family / friend",
  own: "Own savings",
  other: "Other",
};

/** received = money is in hand (cash, transfer, cleared cheque); pending = cheque not yet cleared or promised. */
export const INCOME_STATUSES = ["received", "pending"] as const;
export type IncomeStatus = (typeof INCOME_STATUSES)[number];
export const INCOME_STATUS_LABELS: Record<IncomeStatus, string> = {
  received: "Received",
  pending: "Pending / not cleared",
};
