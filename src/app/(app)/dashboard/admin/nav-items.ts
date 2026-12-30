// The admin area's sections, for the sidebar (desktop) and the tab strip (phones). Labels: `admin.nav.<key>`.
export const ADMIN_BASE = "/dashboard/admin";
/** In reading order: what is happening, what is sold, how the site is set up. Overview stands alone, above the groups. */
export const ADMIN_GROUPS = ["activity", "selling", "setup"] as const;
export const ADMIN_NAV = [
  { key: "overview", path: "", group: null },
  { key: "users", path: "/users", group: "activity" },
  { key: "events", path: "/events", group: "activity" },
  { key: "payments", path: "/payments", group: "activity" },
  { key: "plans", path: "/plans", group: "selling" },
  { key: "coupons", path: "/coupons", group: "selling" },
  { key: "templates", path: "/templates", group: "selling" },
  { key: "site", path: "/site", group: "setup" },
  { key: "logs", path: "/logs", group: "setup" },
  { key: "settings", path: "/settings", group: "setup" }, // WhatsApp, SMS, top-ups: off in prototype mode
] as const;

/** Is `pathname` inside this section? Overview is the area's own address only. */
export const adminActive = (pathname: string, path: string) => (path === "" ? pathname === ADMIN_BASE : pathname.startsWith(ADMIN_BASE + path));
