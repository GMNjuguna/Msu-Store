export const CATEGORIES = [
  "Books & Notes",
  "Electronics",
  "Clothing",
  "Furniture",
  "Home & Kitchen",
  "Sports",
  "Transport",
  "Services",
  "Other",
] as const;

export const CONDITIONS = ["New", "Used"] as const;
export const REPORT_REASONS = [
  "Fake item or scam",
  "Wrong or misleading details",
  "Inappropriate photo or text",
  "Prohibited item",
  "Something else",
] as const;

export const SESSION_COOKIE = "msu_store_session";
export const RESET_COOKIE = "msu_store_reset";
// Old keys are still read so existing sessions keep working across renames.
export const LEGACY_SESSION_COOKIE = "biasharacampus_session";
export const LEGACY_RESET_COOKIE = "biasharacampus_reset";
export const OLDER_SESSION_COOKIE = "msutrade_hub_session";
export const OLDER_RESET_COOKIE = "msutrade_hub_reset";
export const SESSION_DAYS = 30;
export const MAX_PHOTOS = 5;
export const SUPPORT_EMAIL = "masenostore@gmail.com";
