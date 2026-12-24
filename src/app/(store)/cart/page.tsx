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
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Inquiry List</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Shopping Cart
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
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
