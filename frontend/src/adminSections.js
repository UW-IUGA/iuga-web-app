/*
 * Purpose: The one list of officer admin pages. The admin bar, the site navbar's Admin link, and the app's
 *          routes all read it, so a new section is added here and nowhere else in the frontend.
 * Authentication/Authorization Requirements: Each section names the permission that shows it. The pages
 *          themselves still check access through the API.
 * Expected Request Information: A pathname, or a can(permission) check from the auth context.
 * Expected Response Information: The admin paths, the admin home path, and the sections an officer may see.
 *
 * The server gives the same SPA shell to all paths under /admin; React owns the officer page list.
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
  const path = pathname.toLowerCase();
  return path === ADMIN_ROOT_PATH || path.startsWith(`${ADMIN_ROOT_PATH}/`);
}

export function visibleAdminSections(can) {
  return ADMIN_SECTIONS.filter((section) => can(section.permission));
}
