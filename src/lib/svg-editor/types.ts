/**
 * The editable SVG design document.
 *
 * This is a plain, versioned JSON model: Konva only renders it, it never owns
 * it. Keeping the state framework-free makes history, persistence, validation
 * and SVG export unit-testable, and means the document can be reopened after a
 * reload without depending on a canvas instance that no longer exists.
 */

export const EDITOR_VERSION = 1 as const;

/** Resource caps — large designs must not jank the stage on mobile. */
export const EDITOR_LIMITS = {
  objects: 60,
  pathPoints: 400,
  totalPoints: 2000,
  layers: 8,
  minPrintDpi: 300,
  texturePx: 2048,
  maxImageBytes: 2 * 1024 * 1024,
} as const;

export type Vec2 = { x: number; y: number };

export type EditorTool =
  | "select"
  | "rect"
  | "ellipse"
  | "polygon"
  | "line"
  | "pen"
  | "freehand"
  | "text"
  | "image"
  | "eraser";

export type TextAlign = "left" | "center" | "right";
export type FontStyle = "normal" | "bold";

export type NodeBase = {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  /** Top-left in document coordinates. Points are stored relative to this. */
  x: number;
  y: number;
  rotation: number;
  /** 0..1 */
  opacity: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
};

export type ShapeNode =
  | (NodeBase & { type: "rect"; width: number; height: number; cornerRadius: number })
  | (NodeBase & { type: "ellipse"; width: number; height: number })
  | (NodeBase & { type: "polygon"; points: number[] })
  | (NodeBase & { type: "line"; points: number[] })
  | (NodeBase & { type: "path"; points: number[]; closed: boolean })
  | (NodeBase & { type: "freehand"; points: number[] })
  | (NodeBase & {
      type: "text";
      text: string;
      fontFamily: string;
      fontSize: number;
      fontStyle: FontStyle;
      align: TextAlign;
      width: number;
    })
  | (NodeBase & { type: "image"; src: string; width: number; height: number });

export type DesignNode = ShapeNode | (NodeBase & { type: "group"; children: ShapeNode[] });

export type DesignDocument = {
  version: typeof EDITOR_VERSION;
  id: string;
  slug: string;
  name: string;
  zone: string;
  /** Printable area in document pixels. Width is fixed; height follows the zone ratio. */
  width: number;
  height: number;
  nodes: DesignNode[];
  updatedAt: string;
};

export const EDITABLE_FONTS = [
  { id: "poppins", label: "Poppins", css: "Poppins, sans-serif", file: "Poppins-Regular.ttf", bold: "Poppins-Bold.ttf" },
  { id: "anton", label: "Anton", css: "Anton, sans-serif", file: "Anton-Regular.ttf" },
  { id: "courier", label: "Courier Prime", css: "'Courier Prime', monospace", file: "CourierPrime-Regular.ttf", bold: "CourierPrime-Bold.ttf" },
] as const;

export type FontId = (typeof EDITABLE_FONTS)[number]["id"];

export const TOOL_LABELS: Record<EditorTool, string> = {
  select: "Select",
  rect: "Rectangle",
  ellipse: "Ellipse",
  polygon: "Polygon",
  line: "Line",
  pen: "Pen / path",
  freehand: "Freehand",
  text: "Text",
  image: "Image",
  eraser: "Eraser",
};
