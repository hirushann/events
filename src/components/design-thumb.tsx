import { FitText } from "@/components/fit-text";
import { FluidScale } from "@/components/fluid-scale";
import { designToHtml, type PlaceholderData } from "@/lib/design/render-html";
import type { Design } from "@/lib/design/schema";

/**
 * Scaled, static preview of a design: `width` px wide, or as wide as its container when no width is given.
 * Needs the fonts stylesheet on the page (see FontsStylesheet).
 */
export function DesignThumb({ design, data, width }: { design: Design; data: PlaceholderData; width?: number }) {
  const html = designToHtml(design, data);
  const fluid = width === undefined;
  return (
    <div
      aria-hidden
      className="overflow-hidden"
      style={fluid ? { width: "100%", aspectRatio: `${design.width} / ${design.height}` } : { width, height: design.height * (width / design.width) }}
    >
      {fluid && <FluidScale designWidth={design.width} />}
      <div
        // Fluid: invisible (scale 0) until FluidScale has measured the column.
        style={{ transform: fluid ? "scale(var(--s, 0))" : `scale(${width / design.width})`, transformOrigin: "top left", width: design.width }}
        // designToHtml escapes all text and only emits validated values.
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <FitText watch={html} />
    </div>
  );
}
