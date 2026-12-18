"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
import { getPublicEnv } from "@/lib/env";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from "@/features/auth/schemas";
import { addressSchema } from "@/schemas/address";
import type { AuthActionResult } from "@/features/auth/types";

export async function loginAction(
  _prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message || "Invalid login credentials.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      ok: false,
      message: "Invalid email or password.",
    };
  }

  const nextPath = sanitizeRedirectPath(parsed.data.next, "/account");
  revalidatePath("/", "layout");
  redirect(nextPath);
}

export async function registerAction(
  _prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = registerSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message || "Invalid registration details.",
    };
  }

  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const emailRedirectTo = `${NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/auth/callback?next=/account`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo,
    },
  });

  if (error) {
    return {
      ok: false,
      message: "Unable to complete registration. Please check your details or try signing in.",
    };
  }

  if (data.session) {
    redirect("/account");
  }

  return {
    ok: true,
    message: "Account created. Please check your email to verify your address before signing in.",
    redirectTo: "/verify-email",
  };
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function forgotPasswordAction(
  _prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message || "Enter a valid email address.",
    };
  }

  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const redirectTo = `${NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/auth/callback?next=/reset-password`;

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo });

  // Always return a neutral message to prevent account enumeration
  return {
    ok: true,
    message: "If an account exists for that email, a password reset link has been sent.",
  };
}

export async function resetPasswordAction(
  _prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message || "Invalid password.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      message: "Your reset session is invalid or expired. Request a new password reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      ok: false,
      message: error.message || "Unable to update password.",
    };
  }

  return {
    ok: true,
    message: "Password updated successfully.",
    redirectTo: "/account/security",
  };
}

export async function updateProfileAction(
  _prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = updateProfileSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message || "Invalid profile input.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "Authentication required." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
    })
    .eq("id", user.id);

  if (error) {
    return { ok: false, message: error.message || "Unable to update profile." };
  }

  revalidatePath("/account");
  revalidatePath("/account/profile");
  return { ok: true, message: "Profile updated." };
}

export async function createAddressAction(
  _prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = addressSchema.safeParse({
    addressType: formData.get("addressType") || "shipping",
    recipientName: formData.get("recipientName"),
    governorate: formData.get("governorate"),
    delegation: formData.get("delegation"),
    locality: formData.get("locality"),
    line1: formData.get("line1"),
    line2: formData.get("line2"),
    postalCode: formData.get("postalCode"),
    countryCode: formData.get("countryCode") || "TN",
    phone: formData.get("phone"),
    isDefaultShipping: formData.get("isDefaultShipping") === "on",
    isDefaultBilling: formData.get("isDefaultBilling") === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message || "Invalid address input.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "Authentication required." };
  }

  const { error } = await supabase.from("addresses").insert({
    user_id: user.id,
    address_type: parsed.data.addressType,
    recipient_name: parsed.data.recipientName,
    governorate: parsed.data.governorate,
    delegation: parsed.data.delegation,
    locality: parsed.data.locality,
    line1: parsed.data.line1,
    line2: parsed.data.line2,
    postal_code: parsed.data.postalCode,
    country_code: parsed.data.countryCode,
    phone: parsed.data.phone,
    is_default_shipping: parsed.data.isDefaultShipping,
    is_default_billing: parsed.data.isDefaultBilling,
  });

  if (error) {
    return { ok: false, message: error.message || "Unable to save address." };
  }

  revalidatePath("/account/addresses");
  return { ok: true, message: "Address saved." };
}

export async function deleteAddressAction(addressId: string): Promise<AuthActionResult> {
  if (!UUID_REGEX.test(addressId)) {
    return { ok: false, message: "Invalid address identifier." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "Authentication required." };
  }

  const { error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", addressId)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, message: error.message || "Unable to delete address." };
  }

  revalidatePath("/account/addresses");
  return { ok: true, message: "Address removed." };
}
