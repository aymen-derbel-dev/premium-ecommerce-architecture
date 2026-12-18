export interface AuthActionResult {
  ok: boolean;
  message: string;
  redirectTo?: string;
}

export interface ProfileSummary {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  status: "active" | "suspended" | "deactivated";
  createdAt: string;
}

export interface CustomerAddress {
  id: string;
  addressType: "shipping" | "billing" | "both";
  recipientName: string;
  governorate: string;
  delegation: string | null;
  locality: string;
  line1: string;
  line2: string | null;
  postalCode: string | null;
  countryCode: string;
  phone: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
}
