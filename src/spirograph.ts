/**
 * Spirograph (hypotrochoid / epitrochoid) renderer.
 *
 * Emits browser-native ES modules, so relative imports in this project must
 * keep their ".js" extension (see tsconfig.json).
 */
export const SVG_NS = "http://www.w3.org/2000/svg";

export interface SpiroLayer {
  id: string;
  R: number;
  r: number;
  d: number;
  epitrochoid: boolean;
  stroke: string;
  strokeWidth: number;
}

const SCALE = 1000;
const MAX_STEPS = 100_000;

/**
 * Create an element in the SVG namespace while keeping its concrete DOM type
 * (SVGPathElement, SVGSVGElement, ...), so callers get `.style` and
 * `.getTotalLength()` without casts.
 */
function createSvgElement<K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] {
  return document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K];
}

function gcd(a: number, b: number): number {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b !== 0) [a, b] = [b, a % b];
  return a || 1;
}

function buildPathData(layer: SpiroLayer, stepsPerRev = 1360): { dAttr: string; maxRadius: number } {
  const { R, r, d, epitrochoid } = layer;
  const revolutions = Math.round(r * SCALE) / gcd(R * SCALE, r * SCALE);
  const totalSteps = Math.min(revolutions * stepsPerRev, MAX_STEPS);

  const sign = epitrochoid ? 1 : -1;
  const centerDist = R + sign * r;
  const k = centerDist / r;
  const cmds: string[] = [];

  for (let i = 0; i <= totalSteps; i++) {
    const t = (2 * Math.PI * revolutions * i) / totalSteps;
    const x = centerDist * Math.cos(t) + d * Math.cos(k * t);
    const y = centerDist * Math.sin(t) - sign * d * Math.sin(k * t);
    cmds.push(`${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }

  cmds.push("Z");
  return { dAttr: cmds.join(" "), maxRadius: Math.abs(centerDist) + Math.abs(d) };
}

export class SpirographStudio {
  private svg: SVGSVGElement;
  private layers: SpiroLayer[] = [];

  constructor(private readonly host: HTMLElement) {
    this.svg = createSvgElement("svg");
    this.svg.setAttribute("xmlns", SVG_NS);
    this.svg.style.width = "100%";
    this.svg.style.height = "100%";
    this.host.replaceChildren(this.svg);
  }

  /** Add or update a layer and optionally animate its drawing */
  public upsertLayer(layer: SpiroLayer, animate = true): void {
    const idx = this.layers.findIndex((l) => l.id === layer.id);
    if (idx >= 0) this.layers[idx] = layer;
    else this.layers.push(layer);

    this.render(animate ? layer.id : undefined);
  }

  public removeLayer(id: string): void {
    this.layers = this.layers.filter((l) => l.id !== id);
    this.render();
  }

  private render(animateId?: string): void {
    this.svg.replaceChildren();
    let globalMax = 50;

    for (const layer of this.layers) {
      const { dAttr, maxRadius } = buildPathData(layer);
      if (maxRadius > globalMax) globalMax = maxRadius;

      const path = createSvgElement("path");
      path.setAttribute("d", dAttr);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", layer.stroke);
      path.setAttribute("stroke-width", String(layer.strokeWidth));
      path.setAttribute("stroke-linejoin", "round");
      this.svg.appendChild(path);

      // Feature 2: Smooth stroke-dashoffset draw animation
      if (layer.id === animateId) {
        const len = path.getTotalLength();
        path.style.strokeDasharray = `${len}`;
        path.style.strokeDashoffset = `${len}`;
        path.getBoundingClientRect(); // Force style reflow
        path.style.transition = "stroke-dashoffset 2.2s cubic-bezier(0.22, 1, 0.36, 1)";
        path.style.strokeDashoffset = "0";
      }
    }

    const pad = globalMax * 1.06;
    this.svg.setAttribute("viewBox", `${-pad} ${-pad} ${pad * 2} ${pad * 2}`);
  }

  /** Feature 3: Serialize clean SVG and trigger browser download */
  public downloadSVG(filename = "spirograph.svg"): void {
    const clone = this.svg.cloneNode(true) as SVGSVGElement;
    // Strip inline animation styles so exported vectors render immediately in Illustrator/Figma
    clone.querySelectorAll("path").forEach((p) => p.removeAttribute("style"));

    const xml = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`], {
      type: "image/svg+xml;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    // Browsers only honour programmatic clicks on anchors inside the document,
    // and the blob URL has to outlive the click for the download to start.
    a.style.display = "none";
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}