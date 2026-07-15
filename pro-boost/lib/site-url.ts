/** Single source of truth for the public site URL. Trailing slash stripped. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://pro-boost.pt"
