// A tap on the closed invitation before React has hydrated has no handler and would be lost: on a slow phone the
// envelope then looks broken. An inline script notes such a tap on <html>, and the entrance acts on it once it's ready.
const ATTR = "data-early-tap";

/** Runs before the entrance is parsed. .lp-bowl and .lp-wick are the lamp's touch targets (scenes.tsx). No backslashes: see guest-view. */
export const EARLY_TAP_JS = `try{(function(r){document.addEventListener("click",function(e){var t=e.target;if(r.getAttribute("${ATTR}")!=="off"&&t&&t.closest&&t.closest("[data-envelope] button,.lp-bowl,.lp-wick"))r.setAttribute("${ATTR}","1")},true)})(document.documentElement)}catch(e){}`;

/** Calls `act` if the guest tapped before hydration. From then on React's own handlers take the taps. Returns the cleanup. */
export function onEarlyTap(act: () => void) {
  const timer = setTimeout(() => {
    const root = document.documentElement;
    const tapped = root.getAttribute(ATTR) === "1";
    root.setAttribute(ATTR, "off");
    if (tapped) act();
  });
  return () => clearTimeout(timer);
}
