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
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Saved Pieces</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Wishlist
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Saved products stored locally in your browser.
        </p>
      </div>
      <WishlistView />
    </div>
  );
}
