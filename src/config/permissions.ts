export type AppRole = "customer" | "admin";

export type Permission =
  | "account:read_own"
  | "account:update_own"
  | "orders:read_own"
  | "addresses:manage_own"
  | "admin:access"
  | "admin:products_manage"
  | "admin:orders_manage"
  | "admin:inventory_manage"
  | "admin:coupons_manage"
  | "admin:inquiries_manage";

export const ROLE_PERMISSIONS: Record<AppRole, readonly Permission[]> = {
  customer: ["account:read_own", "account:update_own", "orders:read_own", "addresses:manage_own"],
  admin: [
    "account:read_own",
    "account:update_own",
    "orders:read_own",
    "addresses:manage_own",
    "admin:access",
    "admin:products_manage",
    "admin:orders_manage",
    "admin:inventory_manage",
    "admin:coupons_manage",
    "admin:inquiries_manage",
  ],
} as const;

export function hasPermission(role: AppRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
