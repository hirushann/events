"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Adds a template-font stylesheet only when its section comes near the viewport, so pages
 * that show cards far down (the landing page) don't download card fonts for visitors who
 * never scroll there. `<FitText>` refits the cards once the fonts arrive.
 */
export function FontsWhenNear({ href, children }: { href: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref}>
      {near && <link rel="stylesheet" href={href} precedence="default" />}
      {children}
    </div>
  );
}
