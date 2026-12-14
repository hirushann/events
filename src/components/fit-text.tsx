"use client";

import { useEffect, useRef } from "react";
import { fitDesignText } from "@/lib/design/render-html";

/**
 * Put next to card HTML from designToHtml: shrinks text that is too long for its box (see fitDesignText),
 * again when fonts arrive, and whenever `watch` changes (new HTML).
 */
export function FitText({ watch }: { watch?: unknown }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = ref.current?.parentElement;
    if (!root) return;
    const run = () => fitDesignText(root);
    run();
    document.fonts?.addEventListener("loadingdone", run);
    return () => document.fonts?.removeEventListener("loadingdone", run);
  }, [watch]);
  return <span ref={ref} hidden />;
}
