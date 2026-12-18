import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/security/permissions";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const nextRaw = typeof raw.next === "string" ? raw.next : undefined;
  const safeNext = sanitizeRedirectPath(nextRaw, "/account");
  const callbackError = raw.error === "auth_callback_failed";

  const user = await getAuthenticatedUser();
  if (user) {
    redirect(safeNext);
  }

  return <LoginForm nextPath={safeNext} callbackError={callbackError} />;
}
