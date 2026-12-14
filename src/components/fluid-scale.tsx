"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Sets --s on its parent to (parent width / designWidth) and keeps it current, so a card laid out at its own
 * width can be scaled to whatever column it sits in (see DesignThumb without a width).
 */
export function FluidScale({ designWidth }: { designWidth: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const fit = () => box.clientWidth && box.style.setProperty("--s", String(box.clientWidth / designWidth));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [designWidth]);
  return <span ref={ref} hidden />;
}
