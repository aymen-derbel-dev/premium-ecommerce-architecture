import Link from "next/link";
import { siteConfig } from "@/config/site";
import { StoreNavigation } from "@/components/layout/store-navigation";
import { MobileNavigation } from "@/components/layout/mobile-navigation";
import { HeaderActions } from "@/components/layout/header-actions";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-5">
          <MobileNavigation />
          <Link
            href="/"
            className="font-display text-2xl font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
          >
            {siteConfig.name}
          </Link>
          <StoreNavigation />
        </div>

        <HeaderActions />
      </div>
    </header>
  );
}
