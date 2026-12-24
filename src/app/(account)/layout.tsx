import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireAuth } from "@/lib/security/permissions";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { AccountNav } from "@/components/layout/account-nav";
import { LogoutButton } from "@/features/auth/components/logout-button";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const { user, role } = await requireAuth("/account");

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-widest text-accent uppercase">
              Customer Space
            </p>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              My Account
            </h1>
            <p className="text-sm text-muted-foreground">
              {user.email} · <span className="capitalize">{role}</span>
            </p>
          </div>
          <LogoutButton />
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <AccountNav />
          </aside>
          <div className="lg:col-span-9">{children}</div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
