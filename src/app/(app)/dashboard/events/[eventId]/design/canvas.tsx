"use client";

import Konva from "konva";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ellipse, Group, Image as KImage, Layer, Line, Rect, Stage, Text, Transformer } from "react-konva";
import { fillText, FIT_MIN, FIT_STEP, type PlaceholderData } from "@/lib/design/render-html";
import { FONTS, type Design, type DesignElement, type Palette } from "@/lib/design/schema";
import { snap, type Guide } from "@/lib/design/snap";

// Konva canvas for one page. Mirrors designToHtml (the export renderer): boxes rotate around their centre, text is
// vertically centred, strokes sit inside the box. Element nodes are Groups centred on the box (offset = half size).

export type Patch = { id: string; patch: Partial<DesignElement> };

const color = (c: string | null, palette: Palette) => (c ? (c in palette ? palette[c as keyof Palette] : c) : undefined);
const FALLBACK = "'Noto Sans Sinhala','Noto Sans Tamil'";
const fontFamily = (font: keyof typeof FONTS) =>
  `'${font}',${FALLBACK},${/Sans|Montserrat|Poppins|Catamaran|Yaldevi/.test(font) ? "sans-serif" : "serif"}`;
const normRotation = (r: number) => ((((r + 180) % 360) + 360) % 360) - 180;
const coarse = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

function useImage(src: string | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) return;
    const el = new window.Image();
    el.onload = () => setImg(el);
    el.src = src;
    return () => {
      el.onload = null;
    };
  }, [src]);
  return src ? img : null;
}

/** Image drawn into a w×h box like CSS object-fit (cover crops, contain letterboxes), with rounded corners. */
function FittedImage({ src, w, h, fit, radius }: { src: string; w: number; h: number; fit: "cover" | "contain"; radius: number }) {
  const img = useImage(src);
  if (!img) return <Rect width={w} height={h} fill="#00000008" />;
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const clip = radius
    ? (ctx: Konva.Context) => {
        const r = Math.min(radius, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.arcTo(w, 0, w, h, r);
        ctx.arcTo(w, h, 0, h, r);
        ctx.arcTo(0, h, 0, 0, r);
        ctx.arcTo(0, 0, w, 0, r);
        ctx.closePath();
      }
    : undefined;
  if (fit === "cover") {
    const s = Math.max(w / iw, h / ih);
    const cw = w / s;
    const ch = h / s;
    return (
      <Group clipFunc={clip}>
        <KImage image={img} width={w} height={h} crop={{ x: (iw - cw) / 2, y: (ih - ch) / 2, width: cw, height: ch }} />
      </Group>
    );
  }
  const s = Math.min(w / iw, h / ih);
  return (
    <Group clipFunc={clip}>
      <KImage image={img} x={(w - iw * s) / 2} y={(h - ih * s) / 2} width={iw * s} height={ih * s} />
    </Group>
  );
}

type TextEl = Extract<DesignElement, { type: "text" }>;
const fontStyle = (el: TextEl) => [el.italic && "italic", el.bold && "bold"].filter(Boolean).join(" ") || "normal";

/**
 * The font size at which the text fits its box: the designed size, or smaller for a long pair of names.
 * Mirrors fitDesignText (the HTML renderer): wrap onto more lines, never cut a word, stop at FIT_MIN.
 */
function fittedSize(el: TextEl, text: string): number {
  const probe = new Konva.Text({ text, width: el.width, fontFamily: fontFamily(el.font), fontStyle: fontStyle(el), lineHeight: el.lineHeight, letterSpacing: el.letterSpacing, wrap: "word" });
  const words = text.split(/\s+/).filter(Boolean);
  const min = el.size * FIT_MIN;
  let size = el.size;
  for (;;) {
    probe.fontSize(size);
    const widest = Math.max(0, ...words.map((w) => probe.measureSize(w).width + el.letterSpacing * w.length));
    if (size <= min || (probe.height() <= el.height + 1 && widest <= el.width + 1)) break;
    size = Math.max(min, size * FIT_STEP);
  }
  probe.destroy();
  return size;
}

function ElementBody({ el, palette, data }: { el: DesignElement; palette: Palette; data: PlaceholderData }) {
  const { width: w, height: h } = el;
  if (el.type === "text") {
    const filled = fillText(el.text, data);
    // A line whose event details are all empty (no address yet) is hidden, as on the real card. The panel offers to add them.
    if (filled === null) return null;
    const shown = el.uppercase ? filled.toUpperCase() : filled;
    return (
      <Text
        width={w}
        height={h}
        text={shown}
        fontFamily={fontFamily(el.font)}
        fontSize={fittedSize(el, shown)}
        fontStyle={fontStyle(el)}
        fill={color(el.color, palette)}
        align={el.align}
        verticalAlign="middle"
        lineHeight={el.lineHeight}
        letterSpacing={el.letterSpacing}
        wrap="word"
      />
    );
  }
  if (el.type === "image") return <FittedImage src={el.src} w={w} h={h} fit={el.fit} radius={el.radius} />;
  const sw = el.shape !== "line" && el.stroke ? el.strokeWidth : 0;
  const fill = color(el.shape === "line" ? (el.stroke ?? el.fill) : el.fill, palette);
  const stroke = sw ? color(el.stroke, palette) : undefined;
  if (el.shape === "ellipse") {
    return <Ellipse x={w / 2} y={h / 2} radiusX={Math.max(0, (w - sw) / 2)} radiusY={Math.max(0, (h - sw) / 2)} fill={fill} stroke={stroke} strokeWidth={sw} />;
  }
  return <Rect x={sw / 2} y={sw / 2} width={Math.max(0, w - sw)} height={Math.max(0, h - sw)} fill={fill} stroke={stroke} strokeWidth={sw} cornerRadius={el.radius} />;
}

export function DesignCanvas({
  page,
  data,
  zoom,
  selected,
  fontsVersion,
  onSelect,
  onChange,
  onPinch,
}: {
  page: Design;
  data: PlaceholderData;
  zoom: number;
  selected: string[];
  fontsVersion: number;
  onSelect: (ids: string[], additive: boolean) => void;
  onChange: (patches: Patch[]) => void;
  onPinch: (factor: number) => void;
}) {
  const stage = useRef<Konva.Stage>(null);
  const transformer = useRef<Konva.Transformer>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const pinch = useRef<number | null>(null);
  const byId = useMemo(() => new Map(page.elements.map((el) => [el.id, el])), [page.elements]);
  const movable = selected.filter((id) => byId.get(id) && !byId.get(id)!.locked);
  const bg = page.background;
  const [touch] = useState(coarse);

  // Attach the transformer to the selected, unlocked nodes.
  useEffect(() => {
    const tr = transformer.current;
    if (!tr) return;
    const nodes = movable.map((id) => stage.current?.findOne(`#${CSS.escape(id)}`)).filter((n): n is Konva.Node => !!n);
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [movable, page.elements, fontsVersion]);

  // Read every selected node back into element boxes (after a drag or transform of one or many).
  const commitNodes = () => {
    const patches: Patch[] = [];
    for (const id of movable) {
      const node = stage.current?.findOne(`#${CSS.escape(id)}`);
      const el = byId.get(id);
      if (!node || !el) continue;
      const width = Math.max(4, el.width * node.scaleX());
      const height = Math.max(4, el.height * node.scaleY());
      node.scale({ x: 1, y: 1 });
      const r = (n: number) => Math.round(n * 10) / 10;
      patches.push({ id, patch: { x: r(node.x() - width / 2), y: r(node.y() - height / 2), width: r(width), height: r(height), rotation: r(normRotation(node.rotation())) } });
    }
    if (patches.length) onChange(patches);
  };

  // Snap guides while dragging a single element (page edges/centre and other elements).
  const dragMove = (el: DesignElement, node: Konva.Node) => {
    if (movable.length !== 1) return;
    const others = page.elements.filter((o) => o.id !== el.id && (!el.groupId || o.groupId !== el.groupId));
    const res = snap({ x: node.x() - el.width / 2, y: node.y() - el.height / 2, width: el.width, height: el.height }, others, page, 6 / zoom);
    node.position({ x: res.x + el.width / 2, y: res.y + el.height / 2 });
    setGuides(res.guides);
  };

  const touches = (e: Konva.KonvaEventObject<TouchEvent>) => {
    const t = e.evt.touches;
    return t.length === 2 ? Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) : null;
  };

  return (
    <Stage
      ref={stage}
      width={page.width * zoom}
      height={page.height * zoom}
      scaleX={zoom}
      scaleY={zoom}
      onMouseDown={(e) => e.target === e.target.getStage() && onSelect([], false)}
      onTouchStart={(e) => {
        pinch.current = touches(e);
      }}
      onTouchMove={(e) => {
        const d = touches(e);
        if (d && pinch.current) {
          e.evt.preventDefault();
          onPinch(d / pinch.current);
          pinch.current = d;
        }
      }}
      onTouchEnd={() => {
        pinch.current = null;
      }}
    >
      <Layer>
        <Rect
          name="background"
          width={page.width}
          height={page.height}
          fill={color(bg.color, page.palette)}
          onMouseDown={() => onSelect([], false)}
          onTap={() => onSelect([], false)}
        />
        {bg.type === "image" && (
          <Group listening={false}>
            <FittedImage src={bg.src} w={page.width} h={page.height} fit="cover" radius={0} />
          </Group>
        )}
        {page.elements.map((el) => (
          <Group
            key={`${el.id}:${el.type === "text" ? fontsVersion : 0}`}
            id={el.id}
            x={el.x + el.width / 2}
            y={el.y + el.height / 2}
            offsetX={el.width / 2}
            offsetY={el.height / 2}
            rotation={el.rotation}
            opacity={el.opacity}
            // Grouped elements drag once selected, so the transformer moves the whole group together.
            draggable={!el.locked && (!el.groupId || selected.includes(el.id))}
            onMouseDown={(e) => {
              e.cancelBubble = true;
              if (!selected.includes(el.id) || e.evt.shiftKey) onSelect([el.id], e.evt.shiftKey);
            }}
            onTap={(e) => {
              e.cancelBubble = true;
              onSelect([el.id], false);
            }}
            onDragMove={(e) => dragMove(el, e.target)}
            onDragEnd={() => {
              setGuides([]);
              commitNodes();
            }}
          >
            <ElementBody el={el} palette={page.palette} data={data} />
          </Group>
        ))}
        {/* Locked selections can't be moved: show a dashed outline instead of handles. */}
        {selected
          .map((id) => byId.get(id))
          .filter((el): el is DesignElement => !!el?.locked)
          .map((el) => (
            <Rect
              key={`lock-${el.id}`}
              x={el.x + el.width / 2}
              y={el.y + el.height / 2}
              offsetX={el.width / 2}
              offsetY={el.height / 2}
              width={el.width}
              height={el.height}
              rotation={el.rotation}
              stroke="#2563eb"
              strokeWidth={2 / zoom}
              dash={[8 / zoom, 6 / zoom]}
              listening={false}
            />
          ))}
        <Transformer
          ref={transformer}
          rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
          rotationSnapTolerance={4}
          anchorSize={touch ? 22 : 10}
          borderStroke="#2563eb"
          anchorStroke="#2563eb"
          keepRatio={false}
          ignoreStroke
          flipEnabled={false}
          boundBoxFunc={(oldBox, box) => (box.width < 8 || box.height < 8 ? oldBox : box)}
          onTransformEnd={commitNodes}
        />
        {guides.map((g, i) => (
          <Line
            key={i}
            points={g.orientation === "v" ? [g.at, 0, g.at, page.height] : [0, g.at, page.width, g.at]}
            stroke="#ec4899"
            strokeWidth={1 / zoom}
            dash={[6 / zoom, 4 / zoom]}
            listening={false}
          />
        ))}
      </Layer>
    </Stage>
  );
}
