import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/security/permissions";
import { RegisterForm } from "@/features/auth/components/register-form";

export const metadata: Metadata = {
  title: "Create Account",
};

export default async function RegisterPage() {
  const user = await getAuthenticatedUser();
  if (user) {
    redirect("/account");
  }

  return <RegisterForm />;
}
