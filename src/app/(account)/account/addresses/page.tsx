import type { Metadata } from "next";
import { requireAuth } from "@/lib/security/permissions";
import { getOwnAddresses } from "@/features/auth/queries";
import { AddressManager } from "@/features/auth/components/address-manager";

export const metadata: Metadata = {
  title: "Addresses",
};

export default async function AccountAddressesPage() {
  await requireAuth("/account/addresses");
  const { addresses, unavailable } = await getOwnAddresses();

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-4">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Saved Addresses
        </h2>
        <p className="text-sm text-muted-foreground">Manage your shipping and billing addresses.</p>
      </div>

      {unavailable && (
        <div
          role="status"
          className="rounded-md border border-border bg-surface-muted px-4 py-3 text-xs text-muted-foreground"
        >
          Database addresses table is not yet migrated.
        </div>
      )}

      <AddressManager addresses={addresses} />
    </div>
  );
}
