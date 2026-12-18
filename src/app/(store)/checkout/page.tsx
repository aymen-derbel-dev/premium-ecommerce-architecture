import { buildStoreMetadata } from "@/lib/seo/metadata";
import { getAuthenticatedUser } from "@/lib/security/permissions";
import { getOwnAddresses } from "@/features/auth/queries";
import { getActiveShippingMethods } from "@/features/checkout/actions";
import { CheckoutForm } from "@/features/checkout/components/checkout-form";

export const metadata = buildStoreMetadata({
  title: "Checkout",
  description: "Server-validated order checkout.",
  path: "/checkout",
  noIndex: true,
});

export default async function CheckoutPage() {
  const user = await getAuthenticatedUser();
  const [{ addresses }, { methods }] = await Promise.all([
    user ? getOwnAddresses() : Promise.resolve({ addresses: [] }),
    getActiveShippingMethods(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Checkout</h1>
        <p className="text-sm text-muted-foreground">
          Review your order, select a shipping address, and submit for server-authoritative
          validation.
        </p>
      </div>
      <CheckoutForm
        isAuthenticated={Boolean(user)}
        addresses={addresses}
        shippingMethods={methods}
      />
    </div>
  );
}
