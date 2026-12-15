/*
 * Purpose: The one list of officer admin pages. The admin bar, the site navbar's Admin link, and the app's
 *          routes all read it, so a new section is added here and nowhere else in the frontend.
 * Authentication/Authorization Requirements: Each section names the permission required to open its pages.
 *          The API still enforces access to admin data and actions.
 * Expected Request Information: A pathname, or a can(permission) check from the auth context.
 * Expected Response Information: The admin root path and the sections an officer may access.
 *
 * The server keeps its own list of these paths for direct page loads (backend/http/spaRoutes.js). Keep the two in step.
 */

export const ADMIN_ROOT_PATH = "/admin";

export const ADMIN_SECTIONS = [
  {
    key: "shop",
    label: "Shop",
    permission: "shop.purchases.review",
    items: [
      { path: "/admin/shop/pickup", label: "Pickup" },
      { path: "/admin/shop/orders", label: "Orders" },
      { path: "/admin/shop/insights", label: "Insights" },
      { path: "/admin/shop/schedule", label: "Schedule" },
    ],
  },
  {
    key: "members",
    label: "Members",
    permission: "users.roles.manage",
    items: [{ path: "/admin/members/roles", label: "Roles" }],
  },
];

export function isAdminPath(pathname) {
  return (
    pathname === ADMIN_ROOT_PATH || pathname.startsWith(`${ADMIN_ROOT_PATH}/`)
  );
}

export function visibleAdminSections(can) {
  return ADMIN_SECTIONS.filter((section) => can(section.permission));
}
