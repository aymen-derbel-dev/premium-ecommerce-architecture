import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { CustomerAddress, ProfileSummary } from "@/features/auth/types";

interface DbProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  status: "active" | "suspended" | "deactivated";
  created_at: string;
}

interface DbAddressRow {
  id: string;
  address_type: "shipping" | "billing" | "both";
  recipient_name: string;
  governorate: string;
  delegation: string | null;
  locality: string;
  line1: string;
  line2: string | null;
  postal_code: string | null;
  country_code: string;
  phone: string;
  is_default_shipping: boolean;
  is_default_billing: boolean;
}

function isSchemaUnavailable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("Could not find the table"))
  );
}

export async function getOwnProfile(): Promise<{
  profile: ProfileSummary | null;
  unavailable?: boolean;
}> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { profile: null };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, phone, status, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    if (isSchemaUnavailable(error)) {
      return {
        profile: {
          id: user.id,
          email: user.email ?? "",
          fullName: null,
          phone: null,
          status: "active",
          createdAt: user.created_at,
        },
        unavailable: true,
      };
    }
    throw new Error(error.message);
  }

  if (!data) {
    return {
      profile: {
        id: user.id,
        email: user.email ?? "",
        fullName: null,
        phone: null,
        status: "active",
        createdAt: user.created_at,
      },
    };
  }

  const row = data as DbProfileRow;
  return {
    profile: {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      phone: row.phone,
      status: row.status,
      createdAt: row.created_at,
    },
  };
}

export async function getOwnAddresses(): Promise<{
  addresses: CustomerAddress[];
  unavailable?: boolean;
}> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { addresses: [] };
  }

  const { data, error } = await supabase
    .from("addresses")
    .select(
      "id, address_type, recipient_name, governorate, delegation, locality, line1, line2, postal_code, country_code, phone, is_default_shipping, is_default_billing"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    if (isSchemaUnavailable(error)) {
      return { addresses: [], unavailable: true };
    }
    throw new Error(error.message);
  }

  const addresses: CustomerAddress[] = ((data ?? []) as DbAddressRow[]).map((row) => ({
    id: row.id,
    addressType: row.address_type,
    recipientName: row.recipient_name,
    governorate: row.governorate,
    delegation: row.delegation,
    locality: row.locality,
    line1: row.line1,
    line2: row.line2,
    postalCode: row.postal_code,
    countryCode: row.country_code,
    phone: row.phone,
    isDefaultShipping: row.is_default_shipping,
    isDefaultBilling: row.is_default_billing,
  }));

  return { addresses };
}
