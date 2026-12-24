import Link from "next/link";
import { footerNavGroups } from "@/config/navigation";
import { siteConfig } from "@/config/site";

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface-muted/60">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4">
          <div className="col-span-2 space-y-3 md:col-span-1">
            <p className="font-display text-2xl font-semibold tracking-tight text-foreground">
              {siteConfig.name}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {siteConfig.description}
            </p>
            <p className="text-xs font-medium tracking-wider text-accent uppercase">
              Direct WhatsApp Concierge · Tunisia
            </p>
          </div>
          {footerNavGroups.map((group) => (
            <div key={group.title}>
              <h2 className="font-sans text-xs font-semibold tracking-widest text-foreground uppercase">
                {group.title}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-accent"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground">
          <span>
            &copy; {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
          </span>
          <span>Prices &amp; availability confirmed directly on WhatsApp.</span>
        </div>
      </div>
    </footer>
  );
}
