import { buildStoreMetadata } from "@/lib/seo/metadata";
import { getPublicStoreSettings } from "@/lib/store-settings";
import { CartView } from "@/features/cart/components/cart-view";

export const metadata = buildStoreMetadata({
  title: "Cart",
  description: "Review items selected in your inquiry list.",
  path: "/cart",
  noIndex: true,
});

export default async function CartPage() {
  const storeSettings = await getPublicStoreSettings();

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Shopping Cart</h1>
        <p className="text-sm text-muted-foreground">
          Review your selected items and contact the store on WhatsApp to confirm pricing and
          availability.
        </p>
      </div>
      <CartView
        whatsappNumber={storeSettings.whatsappNumber}
        whatsappEnabled={storeSettings.whatsappEnabled}
      />
    </div>
  );
}
