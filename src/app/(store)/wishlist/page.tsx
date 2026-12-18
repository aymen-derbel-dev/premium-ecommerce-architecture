import { buildStoreMetadata } from "@/lib/seo/metadata";
import { WishlistView } from "@/features/wishlist/components/wishlist-view";

export const metadata = buildStoreMetadata({
  title: "Wishlist",
  description: "Saved items in your browser wishlist.",
  path: "/wishlist",
  noIndex: true,
});

export default function WishlistPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Wishlist</h1>
        <p className="text-sm text-muted-foreground">
          Saved products stored locally in your browser.
        </p>
      </div>
      <WishlistView />
    </div>
  );
}
