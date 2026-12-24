import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main
        id="main-content"
        className="atelier-grid-bg flex flex-1 items-center justify-center bg-surface-muted/40 px-4 py-14 sm:px-6"
      >
        <div className="w-full max-w-md">{children}</div>
      </main>
      <Footer />
    </div>
  );
}
