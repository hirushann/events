import { FitText } from "@/components/fit-text";
import { designToHtml, type PlaceholderData } from "@/lib/design/render-html";
import type { Design } from "@/lib/design/schema";

/** Scaled, static preview of a design. Needs the fonts stylesheet on the page (see FontsStylesheet). */
export function DesignThumb({ design, data, width }: { design: Design; data: PlaceholderData; width: number }) {
  const scale = width / design.width;
  const html = designToHtml(design, data);
  return (
    <div aria-hidden className="overflow-hidden" style={{ width, height: design.height * scale }}>
      <div
        style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: design.width }}
        // designToHtml escapes all text and only emits validated values.
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <FitText watch={html} />
    </div>
  );
}
