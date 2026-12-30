"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * A few lines of script that must run before first paint, placed right after the element they set up (they find it
 * as `document.currentScript.previousElementSibling`). In the server's HTML it is a plain inline script. When React
 * builds the element in the browser instead (the host app re-rendering a page it already has), a script tag would
 * never run and React logs an error for it, so the same code is run once from an effect.
 */
export function BootScript({ js }: { js: string }) {
  const hydrating = useSyncExternalStore(never, () => false, () => true);
  const [fromServer] = useState(hydrating); // what the first render was; it stays a script tag if the server sent one
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (fromServer || !mark.current) return;
    const script = document.createElement("script");
    script.text = js;
    mark.current.before(script); // runs now, with the element before it as its previous sibling
    script.remove();
  }, [fromServer, js]);
  return fromServer ? <script dangerouslySetInnerHTML={{ __html: js }} /> : <span ref={mark} hidden />;
}
