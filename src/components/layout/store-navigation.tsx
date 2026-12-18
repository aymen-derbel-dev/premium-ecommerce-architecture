import Link from "next/link";
import { primaryNavItems } from "@/config/navigation";

export function StoreNavigation() {
  return (
    <nav aria-label="Main navigation" className="hidden items-center gap-6 md:flex">
      {primaryNavItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
