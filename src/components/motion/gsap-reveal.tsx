"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

interface GsapRevealProps {
  children: ReactNode;
  className?: string;
  staggerSelector?: string;
  y?: number;
  delay?: number;
}

/**
 * Scroll-triggered GSAP entrance wrapper.
 * Respects `prefers-reduced-motion` and cleans up ScrollTriggers on unmount.
 */
export function GsapReveal({
  children,
  className,
  staggerSelector,
  y = 20,
  delay = 0,
}: GsapRevealProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const ctx = gsap.context(() => {
      const targets = staggerSelector ? el.querySelectorAll(staggerSelector) : el;
      gsap.from(targets, {
        y,
        opacity: 0,
        duration: 0.65,
        delay,
        stagger: staggerSelector ? 0.08 : 0,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          once: true,
        },
      });
    }, containerRef);

    return () => ctx.revert();
  }, [delay, staggerSelector, y]);

  return (
    <div ref={containerRef} className={cn(className)}>
      {children}
    </div>
  );
}
