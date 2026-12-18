import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/config/permissions";
import { sanitizeRedirectPath } from "@/lib/security/redirect";

export interface AuthenticatedContext {
  user: User;
  role: AppRole;
}

/**
 * Verifies the current user server-side via supabase.auth.getUser().
 * Returns null when unauthenticated or if the session is invalid/expired.
 */
export const getAuthenticatedUser = cache(async (): Promise<User | null> => {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;
    return user;
  } catch {
    return null;
  }
});

/**
 * Checks authoritative database admin status using public.is_admin() RPC
 * (backed by public.user_roles, never user_metadata). Fails closed on error.
 */
export const checkIsAdmin = cache(async (): Promise<boolean> => {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) return false;

    const { data, error } = await supabase.rpc("is_admin");
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
});

/**
 * Enforces an authenticated session for Server Components.
 * Redirects to /login?next=<path> when unauthenticated.
 */
export async function requireAuth(nextPath = "/account"): Promise<AuthenticatedContext> {
  const user = await getAuthenticatedUser();
  if (!user) {
    const safeNext = sanitizeRedirectPath(nextPath, "/account");
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }

  const isAdmin = await checkIsAdmin();
  return {
    user,
    role: isAdmin ? "admin" : "customer",
  };
}

/**
 * Enforces authenticated admin privileges for Server Actions / Route Handlers.
 * Throws explicit error codes instead of redirecting.
 */
export async function assertAdminAccess(): Promise<AuthenticatedContext> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }

  const isAdmin = await checkIsAdmin();
  if (!isAdmin) {
    throw new Error("FORBIDDEN");
  }

  return { user, role: "admin" };
}

/**
 * Guards admin Server Component pages that render concurrently with AdminLayout.
 * Redirects unauthenticated visitors cleanly to /login and returns false for
 * authenticated non-admins so AdminLayout renders the Access Denied UI without
 * child-page UNAUTHORIZED/FORBIDDEN errors or unnecessary DAL queries.
 */
export async function requireAdminPageAccess(nextPath = "/admin"): Promise<boolean> {
  const user = await getAuthenticatedUser();
  if (!user) {
    const safeNext = sanitizeRedirectPath(nextPath, "/admin");
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }

  return checkIsAdmin();
}
