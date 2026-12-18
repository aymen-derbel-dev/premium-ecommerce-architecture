"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Layers } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GalleryFrame {
  id: string;
  label: string;
  caption: string;
}

export function ProductGallery({
  productName,
  productType,
}: {
  productName: string;
  productType: string;
}) {
  const frames: GalleryFrame[] = [
    { id: "primary", label: "Overview", caption: `${productName} — primary presentation` },
    { id: "detail", label: "Detail", caption: `${productName} — specification view` },
    { id: "scale", label: "Scale", caption: `${productName} — ${productType} format` },
  ];

  const [activeIndex, setActiveIndex] = useState(0);
  const activeFrame = frames[activeIndex] ?? frames[0]!;
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0.72, y: 6 },
        { opacity: 1, y: 0, duration: 0.3, ease: "power2.out", clearProps: "transform,opacity" }
      );
    }, stageRef);

    return () => ctx.revert();
  }, [activeIndex]);

  return (
    <div className="space-y-3" aria-label={`${productName} media gallery`}>
      <div className="atelier-grid-bg relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface-muted/80 p-8 text-center shadow-[var(--shadow-soft)]">
        <div ref={stageRef} className="flex flex-col items-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface shadow-sm">
            <Layers className="h-6 w-6 text-accent" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-semibold text-foreground">{activeFrame.label}</p>
          <p className="mt-1 text-sm font-medium text-foreground/85">{activeFrame.caption}</p>
          <p className="mt-2 max-w-xs text-xs text-muted-foreground">
            Product photography will appear here once brand media assets are supplied.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5" role="tablist" aria-label="Product views">
        {frames.map((frame, index) => {
          const isSelected = index === activeIndex;
          return (
            <button
              key={frame.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveIndex(index)}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isSelected
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-surface text-muted-foreground hover:border-foreground/30 hover:bg-surface-muted hover:text-foreground"
              )}
            >
              {frame.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
