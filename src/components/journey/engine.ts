// The space journey: a 2D canvas scene plus a few overlay panels.
// Home shows the ring ship. Skim flies through the jobs in about a minute;
// Explore lets the visitor fly anywhere with a joystick, past everything else,
// scattered at random on every visit. React renders the markup (Journey.tsx).
import emailjs from "@emailjs/browser";
import { events, jobs, profile, projects } from "@/content/journey";
import { clamp, ease, lerp, makeSystem, smooth, type PlanetPos, type Pt, type WEvent, type WJob, type WProject } from "./world";

const TAU = Math.PI * 2;
const STAR: Record<string, [string, string, string]> = {
  orange: ["#fff1d6", "#ff9a4d", "255,140,60"],
  yellow: ["#fffbe8", "#ffd66b", "255,200,90"],
  white: ["#ffffff", "#fff1d0", "255,240,210"],
  blue: ["#ffffff", "#a9d4ff", "120,180,255"],
};

const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
const extLink = (href: string) => (/^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "");

export interface JourneyApi {
  destroy: () => void;
  setVisitors: (n: number | null) => void;
}

export function mountJourney(root: HTMLElement): JourneyApi {
  const ac = new AbortController();
  const on = <K extends keyof WindowEventMap>(
    el: Window | HTMLElement,
    ev: K,
    fn: (e: WindowEventMap[K]) => void,
    opts: AddEventListenerOptions = {},
  ) => el.addEventListener(ev, fn as EventListener, { ...opts, signal: ac.signal });
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;

  const css = getComputedStyle(root);
  const FONT_HEAD = css.getPropertyValue("--font-sora").trim() || "Sora, Inter, sans-serif";
  const FONT_BODY = css.getPropertyValue("--font-inter").trim() || "Inter, system-ui, sans-serif";


  // ================= canvas setup =================
  const cv = $<HTMLCanvasElement>("sj-canvas");
  const c = cv.getContext("2d")!;
  let W = 0,
    H = 0,
    S = 1,
    MOB = false;
  function resize() {
    const DPR = Math.min(2, devicePixelRatio || 1);
    W = innerWidth;
    H = innerHeight;
    MOB = W < 760;
    cv.width = W * DPR;
    cv.height = H * DPR;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    S = MOB ? Math.min(W / 430, H / 880) : Math.min(W / 1000, H / 760);
  }
  on(window, "resize", resize);
  resize();

  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const layers = [0.04, 0.12, 0.3].map((p, li) => ({
    p,
    stars: Array.from({ length: [240, 140, 60][li] }, () => ({
      x: rnd(),
      y: rnd(),
      r: [0.5, 0.9, 1.5][li] * (0.6 + rnd() * 0.8),
      a: 0.3 + rnd() * 0.6,
      tw: rnd() * 6,
    })),
  }));

  const view = { x: 0, y: 0, z: 1, ox: 0, oy: 0 };
  const toS = (x: number, y: number): [number, number] => [(x - view.x) * view.z + view.ox, (y - view.y) * view.z + view.oy];
  const vis = (sx: number, sy: number, r: number) => sx > -r && sx < W + r && sy > -r && sy < H + r;

  function glow(x: number, y: number, r: number, stops: [number, string][]) {
    if (r <= 0 || !isFinite(r)) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([o, k]) => g.addColorStop(o, k));
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
  function label(x: number, y: number, txt: string, sub: string, col: string, extra?: boolean) {
    if (extra) sub = "Extracurricular · " + sub;
    c.textAlign = "center";
    c.textBaseline = "bottom";
    c.font = `600 ${MOB ? 13 : 15}px ${FONT_HEAD}`;
    c.fillStyle = col;
    c.fillText(txt, x, y);
    if (sub) {
      c.font = `400 ${MOB ? 12 : 13}px ${FONT_BODY}`;
      c.fillStyle = "#9aa1b8";
      c.fillText(sub, x, y + 17);
    }
  }
  function small(x: number, y: number, txt: string, col = "#c9cede", size = 12, align: CanvasTextAlign = "center") {
    c.textAlign = align;
    c.textBaseline = "middle";
    c.font = `500 ${size}px ${FONT_BODY}`;
    c.fillStyle = col;
    c.fillText(txt, x, y);
  }

  function stars(t: number, px: number, py: number, streak: number) {
    for (const L of layers) {
      const tw = W + 40,
        th = H + 40;
      for (const s of L.stars) {
        const x = ((((s.x * tw - px * L.p) % tw) + tw) % tw) - 20,
          y = ((((s.y * th - py * L.p) % th) + th) % th) - 20;
        c.globalAlpha = s.a * (0.75 + 0.25 * Math.sin(t * 1.3 + s.tw));
        c.fillStyle = "#fff";
        if (streak > 0) c.fillRect(x - streak * L.p * 30, y, streak * L.p * 30 + s.r, s.r);
        else {
          c.beginPath();
          c.arc(x, y, s.r, 0, TAU);
          c.fill();
        }
      }
    }
    c.globalAlpha = 1;
  }

  // ================= planets & stars =================
  function drawStar(x: number, y: number, r: number, type: string, flare: number) {
    const s = STAR[type];
    glow(x, y, r * 6 * flare, [
      [0, `rgba(${s[2]},.42)`],
      [0.3, `rgba(${s[2]},.12)`],
      [1, `rgba(${s[2]},0)`],
    ]);
    glow(x, y, r * 1.3, [
      [0, s[0]],
      [0.55, s[1]],
      [1, `rgba(${s[2]},0)`],
    ]);
    c.fillStyle = s[0];
    c.beginPath();
    c.arc(x, y, r * 0.75, 0, TAU);
    c.fill();
  }
  function shade(x: number, y: number, r: number, lx: number, ly: number) {
    const d = Math.hypot(x - lx, y - ly) || 1,
      ux = (x - lx) / d,
      uy = (y - ly) / d;
    const g = c.createLinearGradient(x - ux * r, y - uy * r, x + ux * r, y + uy * r);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.55, "rgba(0,0,8,.15)");
    g.addColorStop(1, "rgba(0,0,8,.78)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
  function ringPart(x: number, y: number, r: number, front: boolean) {
    c.strokeStyle = "rgba(230,210,170,.7)";
    c.lineWidth = Math.max(1.5, r * 0.18);
    c.beginPath();
    c.ellipse(x, y, r * 1.9, r * 0.5, -0.3, front ? 0 : Math.PI, front ? Math.PI : TAU);
    c.stroke();
  }
  function planet(x: number, y: number, r: number, kind: string, lx: number, ly: number, t: number) {
    if (kind === "gas") ringPart(x, y, r, false);
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.clip();
    if (kind === "rocky") {
      c.fillStyle = "#8a7a6a";
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
      c.fillStyle = "#6a5c50";
      [
        [0.3, -0.2, 0.25],
        [-0.35, 0.3, 0.18],
        [-0.1, -0.45, 0.14],
        [0.4, 0.4, 0.12],
      ].forEach(([a, b, s]) => {
        c.beginPath();
        c.arc(x + a * r, y + b * r, s * r, 0, TAU);
        c.fill();
      });
    } else if (kind === "gas") {
      ["#e8c48a", "#c98f5a", "#f0d9a8", "#b07a4a", "#e2b47a"].forEach((k, i) => {
        c.fillStyle = k;
        c.fillRect(x - r, y - r + i * r * 0.4, 2 * r, r * 0.42);
      });
    } else if (kind === "ice") {
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(1, "#7fc8e8");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
      c.fillStyle = "rgba(255,255,255,.9)";
      c.fillRect(x - r, y - r, 2 * r, r * 0.35);
    } else if (kind === "lava") {
      c.fillStyle = "#2a1a16";
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
      c.strokeStyle = `rgba(255,${120 + 40 * Math.sin(t * 3)},40,.95)`;
      c.lineWidth = Math.max(1, r * 0.1);
      c.beginPath();
      c.moveTo(x - r, y - r * 0.3);
      c.lineTo(x - r * 0.2, y);
      c.lineTo(x + r * 0.1, y - r * 0.5);
      c.moveTo(x - r * 0.2, y);
      c.lineTo(x + r * 0.3, y + r * 0.5);
      c.lineTo(x + r, y + r * 0.2);
      c.stroke();
    } else if (kind === "ocean") {
      c.fillStyle = "#2b6cc4";
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
      c.fillStyle = "#4fae6a";
      [
        [-0.3, -0.2, 0.35],
        [0.35, 0.3, 0.28],
      ].forEach(([a, b, s]) => {
        c.beginPath();
        c.ellipse(x + a * r, y + b * r, s * r, s * r * 0.7, 0.4, 0, TAU);
        c.fill();
      });
    } else {
      c.fillStyle = "#d39a62";
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
      c.strokeStyle = "rgba(150,90,50,.6)";
      c.lineWidth = Math.max(1, r * 0.08);
      for (let k = -1; k <= 1; k++) {
        c.beginPath();
        c.ellipse(x, y + k * r * 0.4, r, r * 0.12, 0, 0, TAU);
        c.stroke();
      }
    }
    c.restore();
    shade(x, y, r, lx, ly);
    if (kind === "gas") ringPart(x, y, r, true);
  }


  type Hit =
    | { type: "planet"; x: number; y: number; r: number; job: WJob; idx: number }
    | { type: "project"; x: number; y: number; r: number; p: WProject }
    | { type: "obj"; x: number; y: number; r: number; o: Obj }
    | { type: "ship" | "pitch"; x: number; y: number; r: number };
  let hits: Hit[] = [];
  let egg: { start: number; was: boolean } | null = null;

  function hexPath(x: number, y: number, r: number, ry: number, rot: number) {
    c.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = rot + (k * Math.PI) / 3;
      const px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * ry;
      if (k) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.closePath();
  }
  function drawProject(P: WProject, t: number) {
    const [sx, sy] = toS(P.x, P.y),
      z = view.z;
    if (!vis(sx, sy, 260 * z + 60)) return;
    if (P.status === "in-progress") return drawProtostar(P, sx, sy, z, t);
    glow(sx, sy, 170 * z, [
      [0, "rgba(94,224,255,.22)"],
      [1, "rgba(94,224,255,0)"],
    ]);
    const rings = P.points.map((_, i) => 70 + i * 42);
    rings.forEach((r, i) => {
      c.setLineDash([6, 6]);
      c.strokeStyle = "rgba(94,224,255,.32)";
      c.lineWidth = 1;
      hexPath(sx, sy, r * z, r * 0.46 * z, i * 0.3);
      c.stroke();
      c.setLineDash([]);
    });
    c.save();
    c.translate(sx, sy);
    c.rotate(t * 0.4);
    c.strokeStyle = "#5ee0ff";
    c.lineWidth = 2;
    hexPath(0, 0, 24 * z, 24 * z, 0);
    c.stroke();
    c.rotate(-t * 0.8);
    c.strokeStyle = "rgba(94,224,255,.6)";
    hexPath(0, 0, 16 * z, 16 * z, 0.5);
    c.stroke();
    c.restore();
    glow(sx, sy, 13 * z, [
      [0, "#ffffff"],
      [0.5, "#9ff0ff"],
      [1, "rgba(94,224,255,0)"],
    ]);
    rings.forEach((r, i) => {
      const a = t * (0.22 - i * 0.04) + i * 2;
      const x = sx + Math.cos(a) * r * z,
        y = sy + Math.sin(a) * r * 0.46 * z,
        s = Math.max(3, 8 * z);
      c.fillStyle = "#bff4ff";
      c.fillRect(x - s / 2, y - s / 2, s, s);
      c.fillStyle = "rgba(94,224,255,.7)";
      c.fillRect(x - s * 2.1, y - s * 0.25, s * 1.3, s * 0.5);
      c.fillRect(x + s * 0.8, y - s * 0.25, s * 1.3, s * 0.5);
    });
    label(sx, sy - (rings[rings.length - 1] * 0.46 + 28) * z, P.name, "Project", "#9ff0ff");
    hits.push({ type: "project", x: sx, y: sy, r: Math.max(40, 120 * z), p: P });
  }
  // a project still being built: a young star forming inside its dust cloud
  function drawProtostar(P: WProject, sx: number, sy: number, z: number, t: number) {
    const pul = 0.85 + 0.15 * Math.sin(t * 1.7);
    glow(sx, sy, 190 * z, [
      [0, "rgba(255,150,90,.20)"],
      [0.5, "rgba(140,70,60,.10)"],
      [1, "rgba(0,0,0,0)"],
    ]);
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + t * 0.06 * (k % 2 ? 1 : -1),
        d = (40 + k * 9) * z;
      glow(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.5, (55 - k * 3) * z, [
        [0, "rgba(120,80,90,.22)"],
        [1, "rgba(60,30,40,0)"],
      ]);
    }
    [1, -1].forEach((sg) => {
      const g = c.createLinearGradient(sx, sy, sx, sy - sg * 150 * z);
      g.addColorStop(0, "rgba(255,200,160,.45)");
      g.addColorStop(1, "rgba(255,200,160,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(sx - 3 * z, sy);
      c.lineTo(sx - 14 * z, sy - sg * 150 * z);
      c.lineTo(sx + 14 * z, sy - sg * 150 * z);
      c.lineTo(sx + 3 * z, sy);
      c.fill();
    });
    c.strokeStyle = "rgba(255,170,110,.45)";
    c.lineWidth = 5 * z;
    c.beginPath();
    c.ellipse(sx, sy, 48 * z, 11 * z, -0.1, 0, TAU);
    c.stroke();
    glow(sx, sy, 26 * z * pul, [
      [0, "#fff4e0"],
      [0.4, "rgba(255,170,100,.85)"],
      [1, "rgba(255,120,60,0)"],
    ]);
    label(sx, sy - 110 * z, P.name, "Protostar · Project in progress", "#ffc8a0");
    hits.push({ type: "project", x: sx, y: sy, r: Math.max(40, 110 * z), p: P });
  }


  function drawEvent(e: WEvent, t: number) {
    const [sx, sy] = toS(e.x, e.y),
      z = view.z;
    if (!vis(sx, sy, 420 * z + 80)) return;
    const L = e.mapLabel;
    switch (e.kind) {
      case "binary": {
        const a = t * 0.9,
          d = 34 * z;
        drawStar(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.45, 13 * z, "orange", 1);
        drawStar(sx - Math.cos(a) * d, sy - Math.sin(a) * d * 0.45, 11 * z, "white", 1);
        c.strokeStyle = "rgba(255,220,170,.15)";
        c.beginPath();
        c.ellipse(sx, sy, d, d * 0.45, 0, 0, TAU);
        c.stroke();
        label(sx, sy - 70 * z, "Binary stars", L, "#ffc2d4", true);
        break;
      }
      case "aurora": {
        const r = 40 * z;
        const g = c.createRadialGradient(sx - r * 0.3, sy - r * 0.3, 0, sx, sy, r);
        g.addColorStop(0, "#3a4a6a");
        g.addColorStop(1, "#0c1222");
        c.fillStyle = g;
        c.beginPath();
        c.arc(sx, sy, r, 0, TAU);
        c.fill();
        for (let k = 0; k < 7; k++) {
          const xx = sx - r * 0.8 + k * r * 0.27,
            h = r * (0.9 + 0.35 * Math.sin(t * 1.5 + k));
          const gg = c.createLinearGradient(xx, sy - r * 0.75 - h, xx, sy - r * 0.6);
          gg.addColorStop(0, "rgba(120,255,200,0)");
          gg.addColorStop(0.6, k % 2 ? "rgba(120,255,190,.55)" : "rgba(190,140,255,.5)");
          gg.addColorStop(1, "rgba(120,255,200,0)");
          c.fillStyle = gg;
          c.beginPath();
          c.ellipse(xx + Math.sin(t + k) * 4 * z, sy - r * 0.7 - h / 2, r * 0.12, h / 2, 0.15 * Math.sin(t * 0.7 + k), 0, TAU);
          c.fill();
        }
        label(sx, sy - r * 2.2 - 14, "Aurora", L, "#bff7de", true);
        break;
      }
      case "nebula":
        (
          [
            [0, 0, 150, "255,120,190"],
            [-80, 40, 120, "94,224,255"],
            [90, -30, 110, "183,156,255"],
            [30, 60, 90, "255,196,107"],
          ] as [number, number, number, string][]
        ).forEach(([dx, dy, r, col], k) =>
          glow(sx + dx * z + Math.sin(t * 0.3 + k) * 6 * z, sy + dy * z, r * z, [
            [0, `rgba(${col},.32)`],
            [1, `rgba(${col},0)`],
          ]),
        );
        label(sx, sy - 150 * z, "Nebula", L, "#ffc2d4", true);
        break;
      case "comet": {
        const k = t % 30,
          x = sx + (160 - k * 11) * z,
          y = sy + (-40 + k * 4) * z,
          len = 300 * z;
        const g = c.createLinearGradient(x, y, x + len * 0.93, y - len * 0.34);
        g.addColorStop(0, "rgba(200,240,255,.7)");
        g.addColorStop(1, "rgba(200,240,255,0)");
        c.strokeStyle = g;
        c.lineCap = "round";
        for (let i = -2; i <= 2; i++) {
          c.lineWidth = (6 - Math.abs(i) * 2) * z + 0.5;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + len * 0.93 + i * 5 * z, y - len * 0.34 + i * 12 * z);
          c.stroke();
        }
        c.lineCap = "butt";
        glow(x, y, 18 * z, [
          [0, "#fff"],
          [0.4, "rgba(190,235,255,.8)"],
          [1, "rgba(190,235,255,0)"],
        ]);
        label(x, y - 34 * z, "Comet", L, "#ffc2d4", true);
        break;
      }
      case "meteor":
        for (let m = 0; m < 26; m++) {
          const ph = (t * 0.5 + m * 0.137) % 1,
            mx = sx + (((m * 97) % 400) - 200) * z + ph * 180 * z,
            my = sy + (((m * 53) % 240) - 120) * z - ph * 90 * z;
          c.strokeStyle = `rgba(255,${180 + (m % 3) * 25},${150 + (m % 4) * 25},${0.75 * (1 - ph)})`;
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(mx, my);
          c.lineTo(mx - 50 * z, my + 25 * z);
          c.stroke();
        }
        label(sx, sy - 150 * z, "Meteor shower", L, "#ffc2d4", true);
        break;
      case "pulsar": {
        const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2.4)), 8),
          a = t * 2.2;
        c.save();
        c.translate(sx, sy);
        c.rotate(a);
        [1, -1].forEach((sg) => {
          const g = c.createLinearGradient(0, 0, 0, sg * 230 * z);
          g.addColorStop(0, `rgba(180,220,255,${0.5 + 0.4 * beat})`);
          g.addColorStop(1, "rgba(180,220,255,0)");
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(-6 * z, 0);
          c.lineTo(-30 * z, sg * 230 * z);
          c.lineTo(30 * z, sg * 230 * z);
          c.lineTo(6 * z, 0);
          c.fill();
        });
        c.restore();
        glow(sx, sy, (26 + 20 * beat) * z, [
          [0, "#fff"],
          [0.4, "rgba(170,210,255,.8)"],
          [1, "rgba(170,210,255,0)"],
        ]);
        c.strokeStyle = `rgba(255,196,107,${0.5 * beat})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(sx, sy, (40 + 50 * beat) * z, 0, TAU);
        c.stroke();
        label(sx, sy - 110 * z, "Pulsar", L, "#ffc2d4", true);
        break;
      }
      case "station":
        c.save();
        c.translate(sx, sy);
        c.rotate(t * 0.15);
        c.fillStyle = "#9aa3b6";
        c.fillRect(-70 * z, -5 * z, 140 * z, 10 * z);
        c.fillStyle = "#d9dde7";
        c.fillRect(-18 * z, -18 * z, 36 * z, 36 * z);
        c.fillStyle = "#2c4c8a";
        [-1, 1].forEach((sg) => c.fillRect(sg * 70 * z - (sg > 0 ? 0 : 46 * z), -22 * z, 46 * z, 44 * z));
        for (let k = 0; k < 8; k++) {
          c.fillStyle = `hsl(${k * 45},90%,65%)`;
          c.beginPath();
          c.arc(-60 * z + k * 17 * z, -12 * z, 2.6 * z + 0.5, 0, TAU);
          c.fill();
        }
        c.restore();
        label(sx, sy - 70 * z, "Space station", L, "#ffc2d4", true);
        break;
      case "quasar":
        [1, -1].forEach((sg) => {
          const g = c.createLinearGradient(sx, sy, sx + sg * 40 * z, sy - sg * 260 * z);
          g.addColorStop(0, "rgba(200,180,255,.8)");
          g.addColorStop(1, "rgba(200,180,255,0)");
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(sx - 5 * z, sy);
          c.lineTo(sx + sg * 40 * z - 18 * z, sy - sg * 260 * z);
          c.lineTo(sx + sg * 40 * z + 18 * z, sy - sg * 260 * z);
          c.lineTo(sx + 5 * z, sy);
          c.fill();
        });
        c.strokeStyle = "rgba(255,200,150,.5)";
        c.lineWidth = 6 * z;
        c.beginPath();
        c.ellipse(sx, sy, 60 * z, 14 * z, -0.15, 0, TAU);
        c.stroke();
        glow(sx, sy, (60 + 8 * Math.sin(t * 3)) * z, [
          [0, "#ffffff"],
          [0.2, "rgba(220,200,255,.9)"],
          [1, "rgba(160,120,255,0)"],
        ]);
        label(sx + 90 * z, sy - 30 * z, "Quasar", "Education · " + L, "#9be3b0");
        break;
      case "supernova": {
        const ph = (t * 0.25) % 1;
        for (let k = 0; k < 3; k++) {
          const p = (ph + k / 3) % 1;
          c.strokeStyle = `rgba(255,${150 + 60 * k},${180 - 40 * k},${0.6 * (1 - p)})`;
          c.lineWidth = (10 * (1 - p) + 1) * z;
          c.beginPath();
          c.arc(sx, sy, (30 + p * 220) * z, 0, TAU);
          c.stroke();
        }
        glow(sx, sy, 90 * z, [
          [0, "#fff"],
          [0.25, "rgba(255,190,220,.85)"],
          [1, "rgba(255,120,160,0)"],
        ]);
        for (let k = 0; k < 12; k++) {
          const a = k * 0.52;
          c.strokeStyle = "rgba(255,230,240,.35)";
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(sx + Math.cos(a) * 50 * z, sy + Math.sin(a) * 50 * z);
          c.lineTo(sx + Math.cos(a) * 150 * z, sy + Math.sin(a) * 150 * z);
          c.stroke();
        }
        label(sx, sy - 260 * z, "Supernova", "Education · " + L, "#9be3b0");
        break;
      }
      case "eclipse": {
        const r = 48 * z;
        for (let k = 0; k < 16; k++) {
          const a = (k * TAU) / 16 + t * 0.05,
            Ln = (80 + 25 * Math.sin(t * 2 + k)) * z;
          c.strokeStyle = "rgba(255,240,220,.25)";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
          c.lineTo(sx + Math.cos(a) * (r + Ln), sy + Math.sin(a) * (r + Ln));
          c.stroke();
        }
        glow(sx, sy, r * 2.4, [
          [0.35, "rgba(255,245,230,.9)"],
          [0.5, "rgba(255,220,180,.35)"],
          [1, "rgba(255,220,180,0)"],
        ]);
        c.fillStyle = "#04050c";
        c.beginPath();
        c.arc(sx + 2 * z, sy, r, 0, TAU);
        c.fill();
        label(sx, sy - r * 3.1, "Solar eclipse", L, "#ffc2d4", true);
        break;
      }
      case "hole": {
        const r = 62 * z;
        glow(sx, sy, r * 5.5, [
          [0, "rgba(0,0,0,.92)"],
          [0.35, "rgba(30,10,45,.55)"],
          [1, "rgba(0,0,0,0)"],
        ]);
        const disk = (f: number, to: number) => {
          for (let k = 0; k < 5; k++) {
            c.strokeStyle = `rgba(${255 - k * 15},${170 - k * 22},${90 - k * 10},${0.55 - k * 0.08})`;
            c.lineWidth = (10 - k * 1.5) * z;
            c.beginPath();
            c.ellipse(sx, sy, r * (2.6 + k * 0.22), r * (0.5 + k * 0.05), 0, f, to);
            c.stroke();
          }
        };
        disk(Math.PI, TAU);
        c.strokeStyle = "rgba(255,190,120,.55)";
        c.lineWidth = 7 * z;
        c.beginPath();
        c.ellipse(sx, sy, r * 1.45, r * 1.3, 0, Math.PI * 1.05, Math.PI * 1.95);
        c.stroke();
        c.strokeStyle = "rgba(255,190,120,.25)";
        c.lineWidth = 4 * z;
        c.beginPath();
        c.ellipse(sx, sy, r * 1.35, r * 1.2, 0, Math.PI * 0.1, Math.PI * 0.9);
        c.stroke();
        c.fillStyle = "#000";
        c.beginPath();
        c.arc(sx, sy, r, 0, TAU);
        c.fill();
        c.strokeStyle = `rgba(255,235,200,${0.75 + 0.2 * Math.sin(t * 2)})`;
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(sx, sy, r * 1.04, 0, TAU);
        c.stroke();
        disk(0, Math.PI);
        label(sx, sy - r * 2.3, "Black hole", "Spiritual · " + L, "#cdb8ff");
        break;
      }
    }
  }

  // ================= Halo II, the ring ship (simple 3D) =================
  type V3 = [number, number, number];
  interface Face {
    p: V3[];
    col: string;
    spin: boolean;
  }
  const FACES = [
    [0, 1, 3, 2],
    [4, 6, 7, 5],
    [0, 4, 5, 1],
    [2, 3, 7, 6],
    [0, 2, 6, 4],
    [1, 5, 7, 3],
  ];
  function box3(F: Face[], cc: V3, u: V3, v: V3, w: V3, col: string, spin: boolean) {
    const V: V3[] = [];
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        for (const d of [-1, 1])
          V.push([cc[0] + a * u[0] + b * v[0] + d * w[0], cc[1] + a * u[1] + b * v[1] + d * w[1], cc[2] + a * u[2] + b * v[2] + d * w[2]]);
    FACES.forEach((f) => F.push({ p: f.map((i) => V[i]), col, spin }));
  }
  interface Ed {
    z: number;
    xl: number;
    xr: number;
    yl: number;
    yh: number;
  }
  function hexa(F: Face[], e0: Ed, e1: Ed, col: string, spin: boolean, flip: boolean) {
    const V: V3[] = [];
    for (const a of flip ? [1, 0] : [0, 1]) for (const b of [0, 1]) for (const e of [e0, e1]) V.push([a ? e.xr : e.xl, b ? e.yh : e.yl, e.z]);
    FACES.forEach((f) => F.push({ p: f.map((i) => V[i]), col, spin }));
  }
  function shuttle3(F: Face[], x: number, y: number, zb: number, dir: number, spin: boolean) {
    const fl = dir < 0,
      Z = (a: number) => zb + dir * a,
      E = (z: number, xl: number, xr: number, yl: number, yh: number): Ed => ({ z: Z(z), xl: x + xl, xr: x + xr, yl: y - yh, yh: y - yl });
    hexa(F, E(0, -0.07, 0.07, -0.013, 0.013), E(0.5, -0.012, 0.012, -0.006, 0.006), "hull", spin, fl);
    hexa(F, E(0.03, -0.056, 0.056, 0.012, 0.024), E(0.36, -0.02, 0.02, 0.006, 0.013), "deck", spin, fl);
    hexa(F, E(0.2, -0.036, 0.036, 0.016, 0.04), E(0.33, -0.022, 0.022, 0.012, 0.028), "cock", spin, fl);
    hexa(F, E(0.01, -0.21, -0.06, -0.002, 0.004), E(0.25, -0.05, -0.044, -0.002, 0.004), "fin", spin, fl);
    hexa(F, E(0.01, 0.06, 0.21, -0.002, 0.004), E(0.25, 0.044, 0.05, -0.002, 0.004), "fin", spin, fl);
    hexa(F, E(-0.025, -0.05, 0.05, -0.01, 0.01), E(0, -0.05, 0.05, -0.01, 0.01), "dark", spin, fl);
  }
  function buildHalo(withFront: boolean) {
    const F: Face[] = [],
      N = 10;
    for (let k = 0; k < N; k++) {
      const a = (k * TAU) / N,
        ca = Math.cos(a),
        sa = Math.sin(a),
        rad: V3 = [ca, sa, 0],
        tan: V3 = [-sa, ca, 0],
        ax: V3 = [0, 0, 1],
        hab = k % 2 === 0;
      const col = k === 0 ? "pitch" : hab ? "hab" : "foil";
      const sc = (v: V3, s: number): V3 => [v[0] * s, v[1] * s, v[2] * s];
      box3(F, [ca, sa, 0], sc(tan, 0.27), sc(rad, hab ? 0.075 : 0.06), sc(ax, hab ? 0.09 : 0.07), col, true);
      const b = a + Math.PI / N,
        cb = Math.cos(b),
        sb = Math.sin(b);
      box3(F, [cb, sb, 0], [-sb * 0.045, cb * 0.045, 0], [cb * 0.035, sb * 0.035, 0], [0, 0, 0.035], "dark", true);
      if (hab) box3(F, [ca * 0.55, sa * 0.55, 0], sc(rad, 0.36), sc(tan, 0.012), [0, 0, 0.012], "strut", true);
    }
    box3(F, [0, 0, 0], [0.16, 0, 0], [0, 0.16, 0], [0, 0, 0.11], "hub", true);
    box3(F, [0, 0, 0], [0.07, 0, 0], [0, 0.07, 0], [0, 0, 0.26], "hub2", true);
    if (withFront) shuttle3(F, 0, -0.1, 0.26, 1, true);
    shuttle3(F, 0, 0.1, 0.26, 1, true);
    shuttle3(F, 0, 0, -0.26, -1, true);
    return F;
  }
  const HALO_FULL = buildHalo(true),
    HALO_AWAY = buildHalo(false);
  const COL: Record<string, V3> = {
    hab: [226, 230, 238],
    foil: [214, 170, 88],
    dark: [70, 74, 84],
    strut: [170, 178, 192],
    hub: [200, 206, 218],
    hub2: [150, 158, 175],
    hull: [96, 102, 112],
    deck: [236, 238, 242],
    cock: [176, 182, 192],
    fin: [78, 84, 96],
    pitch: [70, 165, 80],
  };
  const TILT = -1.0,
    YAW = 0.5,
    LGT: V3 = [0.4, -0.6, -0.7],
    LGTn = Math.hypot(...LGT);
  function trf(spin: number, tilt: number, yaw: number) {
    const ct = Math.cos(tilt),
      st = Math.sin(tilt),
      cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cs = Math.cos(spin),
      ss = Math.sin(spin);
    return (p: V3, sp: boolean): V3 => {
      let [x, y] = p;
      const z = p[2];
      if (sp) {
        const X = x * cs - y * ss,
          Y = x * ss + y * cs;
        x = X;
        y = Y;
      }
      const X = x * cy + z * sy;
      let Z = -x * sy + z * cy;
      const Y = y * ct - Z * st;
      Z = y * st + Z * ct;
      return [X, Y, Z];
    };
  }
  let shipInfo = { x: -999, y: -999, r: 0, pitch: { x: -999, y: -999 }, dock: { x: 0, y: 0 } };
  function drawHalo(x: number, y: number, size: number, head: number, t: number, thrust: number, away: boolean) {
    const spin = t * 0.22,
      tr = trf(spin, TILT + Math.sin(t * 0.3) * 0.06, YAW);
    const ax = tr([0, 0, 1], false),
      axAng = Math.atan2(ax[1], ax[0]);
    const rot = head - axAng,
      cr = Math.cos(rot),
      sr = Math.sin(rot);
    const scr = (q: V3): [number, number] => [x + (q[0] * cr - q[1] * sr) * size, y + (q[0] * sr + q[1] * cr) * size];
    if (thrust > 0.05) {
      const [bx, by] = scr(tr([0, 0, -0.55], false)),
        [hx, hy] = scr(tr([0, 0, -0.3], false));
      const dx = bx - hx,
        dy = by - hy,
        d = Math.hypot(dx, dy) || 1,
        Ln = size * (0.6 + 1.6 * thrust);
      const g = c.createLinearGradient(hx, hy, hx + (dx / d) * Ln, hy + (dy / d) * Ln);
      g.addColorStop(0, "rgba(150,210,255,.9)");
      g.addColorStop(1, "rgba(90,140,255,0)");
      c.strokeStyle = g;
      c.lineWidth = size * 0.12;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx + (dx / d) * Ln, hy + (dy / d) * Ln);
      c.stroke();
      c.lineCap = "butt";
    }
    const F = away ? HALO_AWAY : HALO_FULL;
    const faces = F.map((f) => {
      const q = f.p.map((p) => tr(p, f.spin));
      const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]],
        e2 = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]];
      return {
        q,
        n: [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]] as V3,
        col: f.col,
        z: (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4,
      };
    });
    faces.sort((a, b) => b.z - a.z);
    for (const f of faces) {
      const nl = Math.hypot(...f.n) || 1;
      if (f.n[2] / nl > 0.02) continue;
      const lit = Math.abs(f.n[0] * LGT[0] + f.n[1] * LGT[1] + f.n[2] * LGT[2]) / (nl * LGTn),
        k = 0.5 + 0.55 * lit,
        cc = COL[f.col];
      c.fillStyle = `rgb(${Math.min(255, (cc[0] * k) | 0)},${Math.min(255, (cc[1] * k) | 0)},${Math.min(255, (cc[2] * k) | 0)})`;
      const P = f.q.map(scr);
      c.beginPath();
      P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      c.closePath();
      c.fill();
      if (size > 30) {
        c.strokeStyle = "rgba(0,0,0,.25)";
        c.lineWidth = 0.6;
        c.stroke();
      }
      if (f.col === "hab" && lit > 0.25 && size > 26) {
        const mx = (P[0][0] + P[2][0]) / 2,
          my = (P[0][1] + P[2][1]) / 2;
        c.fillStyle = "rgba(255,214,140,.85)";
        for (let j = -1; j <= 1; j++) c.fillRect(mx + (P[1][0] - P[0][0]) * 0.25 * j - 1, my + (P[1][1] - P[0][1]) * 0.25 * j - 1, 2, 2);
      }
      if (f.col === "pitch" && size > 26) {
        c.strokeStyle = "rgba(255,255,255,.7)";
        c.lineWidth = 1;
        const m0 = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2],
          m1 = [(P[2][0] + P[3][0]) / 2, (P[2][1] + P[3][1]) / 2];
        c.beginPath();
        c.moveTo(m0[0], m0[1]);
        c.lineTo(m1[0], m1[1]);
        c.stroke();
      }
    }
    const pc = scr(tr([1, 0, 0], true)),
      dk = scr(tr([0, -0.1, 0.5], true));
    shipInfo = { x, y, r: size * 1.15, pitch: { x: pc[0], y: pc[1] }, dock: { x: dk[0], y: dk[1] } };
    hits.push({ type: "pitch", x: pc[0], y: pc[1], r: Math.max(14, size * 0.22) });
    hits.push({ type: "ship", x, y, r: size * 1.15 });
  }
  // 2D shuttle sprite (top view of the same design)
  function sprite(x: number, y: number, ang: number, z: number, flame: boolean, sample: boolean) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    if (flame) {
      const fl = c.createLinearGradient(-z, 0, -z * 4, 0);
      fl.addColorStop(0, "rgba(150,210,255,.9)");
      fl.addColorStop(1, "rgba(150,210,255,0)");
      c.fillStyle = fl;
      c.beginPath();
      c.moveTo(-z, -z * 0.25);
      c.lineTo(-z * 4, 0);
      c.lineTo(-z, z * 0.25);
      c.fill();
    }
    const poly = (pts: number[][], col: string) => {
      c.fillStyle = col;
      c.beginPath();
      pts.forEach(([a, b], i) => (i ? c.lineTo(a * z, b * z) : c.moveTo(a * z, b * z)));
      c.closePath();
      c.fill();
    };
    poly([[-0.9, -0.55], [0.15, -0.4], [-0.6, -1.75], [-1.05, -1.8]], "#4e5462");
    poly([[-0.9, 0.55], [0.15, 0.4], [-0.6, 1.75], [-1.05, 1.8]], "#4e5462");
    poly([[2.2, 0], [-1, -0.6], [-1, 0.6]], "#6a707e");
    poly([[1.6, 0], [-0.75, -0.45], [-0.75, 0.45]], "#e9ebf0");
    poly([[0.95, 0], [0.25, -0.28], [0.25, 0.28]], "#aab0bc");
    if (sample) {
      c.fillStyle = "#5ee0ff";
      c.beginPath();
      c.arc(-0.3 * z, 0, 0.2 * z, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  /** shuttle trip to a planet: tau 0..1.3 out, 1.3..3.1 at the planet, 3.1..4.4 back */
  function trip(from: Pt, to: Pt & { r: number }, tau: number) {
    const qd = (a: Pt, b: Pt, u: number) => {
      const m = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 60 };
      return { x: (1 - u) ** 2 * a.x + 2 * (1 - u) * u * m.x + u * u * b.x, y: (1 - u) ** 2 * a.y + 2 * (1 - u) * u * m.y + u * u * b.y };
    };
    const P = { x: to.x, y: to.y - to.r - 14 };
    let pos: Pt,
      ang: number,
      sample = false,
      flame = true;
    if (tau < 1.3) {
      const u = smooth(tau / 1.3);
      pos = qd(from, P, u);
      const n = qd(from, P, Math.min(1, u + 0.03));
      ang = Math.atan2(n.y - pos.y, n.x - pos.x);
    } else if (tau < 3.1) {
      pos = { x: P.x, y: P.y + Math.sin(tau * 5) * 2 };
      ang = Math.PI / 2;
      flame = false;
      sample = tau > 2;
      c.strokeStyle = "rgba(94,224,255,.75)";
      c.setLineDash([4, 4]);
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(P.x, P.y + 8);
      c.lineTo(to.x, to.y - to.r * 0.4);
      c.stroke();
      c.setLineDash([]);
      if (tau > 2) small(P.x, P.y - 24, "Sample gathered", "#9ff0ff", 12);
    } else if (tau < 4.4) {
      const u = smooth((tau - 3.1) / 1.3);
      pos = qd(P, from, u);
      const n = qd(P, from, Math.min(1, u + 0.03));
      ang = Math.atan2(n.y - pos.y, n.x - pos.x);
      sample = true;
    } else return false;
    sprite(pos.x, pos.y, ang, Math.max(5, 8 * Math.min(1.3, view.z / S)), flame, sample);
    return true;
  }


  function startEgg() {
    egg = { start: performance.now(), was: false };
    closeSheet();
  }
  function drawEgg(now: number) {
    if (!egg) return;
    const k = (now - egg.start) / 1000,
      s = Math.max(26, shipInfo.r);
    const ball0 = { x: shipInfo.pitch.x + s * 0.2, y: shipInfo.pitch.y + s * 0.35 },
      goal = { x: shipInfo.x + s * 2.6, y: shipInfo.y + s * 0.1 };
    if (goal.x + s * 0.6 > W) goal.x = shipInfo.x - s * 2.6;
    const gw = s * 0.9,
      gh = s * 0.55;
    c.strokeStyle = "#fff";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(goal.x - gw / 2, goal.y + gh / 2);
    c.lineTo(goal.x - gw / 2, goal.y - gh / 2);
    c.lineTo(goal.x + gw / 2, goal.y - gh / 2);
    c.lineTo(goal.x + gw / 2, goal.y + gh / 2);
    c.stroke();
    const shake = k > 2.1 && k < 2.6 ? Math.sin(k * 60) * 3 : 0;
    c.strokeStyle = "rgba(255,255,255,.35)";
    c.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      c.beginPath();
      c.moveTo(goal.x - gw / 2 + (i * gw) / 6 + shake, goal.y - gh / 2);
      c.lineTo(goal.x - gw / 2 + (i * gw) / 6, goal.y + gh / 2);
      c.stroke();
    }
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(goal.x - gw / 2, goal.y - gh / 2 + (i * gh) / 4);
      c.lineTo(goal.x + gw / 2, goal.y - gh / 2 + (i * gh) / 4 + shake);
      c.stroke();
    }
    let bp = ball0;
    if (k < 1.2) {
      const u = smooth(k / 1.2);
      sprite(lerp(shipInfo.dock.x, ball0.x - 14, u), lerp(shipInfo.dock.y, ball0.y, u) - Math.sin(u * Math.PI) * 30, 0, 7, true, false);
    } else if (k < 2.2) {
      const u = smooth((k - 1.2) / 1);
      bp = { x: lerp(ball0.x, goal.x, u), y: lerp(ball0.y, goal.y, u) - Math.sin(u * Math.PI) * s * 0.6 };
      sprite(ball0.x - 14, ball0.y, 0, 7, false, false);
    } else {
      bp = { x: goal.x + Math.sin(k * 3) * 2, y: goal.y + gh * 0.25 };
      if (k < 3.4) sprite(ball0.x - 14 - (k - 2.2) * 30, ball0.y - (k - 2.2) * 20, -0.6, 7, true, false);
    }
    c.fillStyle = "#f4f4f4";
    c.beginPath();
    c.arc(bp.x, bp.y, 6, 0, TAU);
    c.fill();
    c.fillStyle = "#222";
    c.beginPath();
    c.arc(bp.x + 1, bp.y - 1, 2.2, 0, TAU);
    c.fill();
    if (k > 2.2) {
      const a = Math.min(1, (k - 2.2) / 0.3) * (k > 4.4 ? Math.max(0, 1 - (k - 4.4) / 0.6) : 1);
      c.globalAlpha = a;
      c.fillStyle = "rgba(212,20,47,.22)";
      c.fillRect(0, 0, W, H);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `600 ${MOB ? 54 : 84}px ${FONT_HEAD}`;
      c.fillStyle = "#d4142f";
      c.strokeStyle = "#fff";
      c.lineWidth = 3;
      const sc = 1 + Math.max(0, 0.3 - (k - 2.2)) * 1.5;
      c.save();
      c.translate(W / 2, H * 0.3);
      c.scale(sc, sc);
      c.strokeText("GOAL!", 0, 0);
      c.fillText("GOAL!", 0, 0);
      c.restore();
      small(W / 2, H * 0.3 + (MOB ? 44 : 62), "You'll Never Walk Alone", "#ffffff", MOB ? 15 : 18);
      c.globalAlpha = 1;
    }
    if (k > 5) {
      if (egg.was && mode === "skim") setPause(false);
      egg = null;
    }
  }

  // ================= backdrop =================
  function drawBG(t: number) {
    c.fillStyle = "#03040a";
    c.fillRect(0, 0, W, H);
    glow(W * 0.8, H * 0.15, Math.max(W, H) * 0.7, [
      [0, "rgba(120,90,200,.10)"],
      [1, "rgba(0,0,0,0)"],
    ]);
    glow(W * 0.1, H * 0.75, Math.max(W, H) * 0.6, [
      [0, "rgba(40,90,160,.09)"],
      [1, "rgba(0,0,0,0)"],
    ]);
    stars(t, view.x * view.z, view.y * view.z, 0);
  }

  // ================= a job's solar system =================
  interface SysOpts {
    local?: number;
    lit?: number;
    done?: number;
  }
  function drawSystem(j: WJob, t: number, o: SysOpts) {
    const [sx, sy] = toS(j.x, j.y),
      z = view.z;
    if (!vis(sx, sy, (j.R + 120) * z)) return;
    const loc = o.local ?? 99,
      draw = Math.min(1, loc / 1.6),
      flare = 1 + Math.max(0, 1 - loc / 1.3) * 1.6;
    for (const p of j.planets) {
      c.strokeStyle = "rgba(255,220,170,.14)";
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(sx, sy, p.r * z, p.r * 0.44 * z, 0, 0, TAU);
      c.stroke();
      if (draw < 1) {
        c.strokeStyle = "rgba(255,230,190,.7)";
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(sx, sy, p.r * z, p.r * 0.44 * z, 0, -Math.PI / 2, -Math.PI / 2 + draw * TAU);
        c.stroke();
      }
    }
    const pos: PlanetPos[] = j.planets.map((p, i) => {
      const a = p.ph + t * p.sp;
      return { p, i, x: sx + Math.cos(a) * p.r * z, y: sy + Math.sin(a) * p.r * 0.44 * z, back: Math.sin(a) < 0 };
    });
    j.pos = pos;
    const dp = (q: PlanetPos) => {
      const r = Math.max(6, q.p.size * z * 1.3),
        lit = q.i === o.lit;
      const pop = smooth((loc - 0.5 - q.i * 0.18) / 0.5);
      if (pop <= 0) return;
      c.globalAlpha = pop;
      if (lit)
        glow(q.x, q.y, r * 3.6, [
          [0, "rgba(255,196,107,.45)"],
          [1, "rgba(255,196,107,0)"],
        ]);
      planet(q.x, q.y, r, q.p.kind, sx, sy, t);
      q.p.moons.forEach((_, k) => {
        const R = r * (1.8 + k * 0.5),
          a = t * (0.8 - k * 0.15) + k * 2.1 + q.i;
        c.fillStyle = "#d8dce6";
        c.beginPath();
        c.arc(q.x + Math.cos(a) * R, q.y + Math.sin(a) * R * 0.45, Math.max(2, r * 0.17), 0, TAU);
        c.fill();
      });
      if (lit || q.i < (o.done ?? -1)) {
        c.strokeStyle = lit ? "#ffc46b" : "rgba(255,196,107,.45)";
        c.lineWidth = lit ? 2 : 1;
        c.beginPath();
        c.arc(q.x, q.y, r + (lit ? 6 : 4), 0, TAU);
        c.stroke();
      }
      c.globalAlpha = 1;
      hits.push({ type: "planet", x: q.x, y: q.y, r: Math.max(26, r + 10), job: j, idx: q.i });
    };
    pos.filter((q) => q.back).forEach(dp);
    drawStar(sx, sy, j.sr * z * 1.2, j.star, flare);
    pos.filter((q) => !q.back).forEach(dp);
    label(sx, sy - j.R * 0.44 * z - 34, j.company, "Job · " + j.period.replace(/[A-Z][a-z]{2} /g, ""), "#ffd89a");
  }
  const NEXT: Pt = { x: 2660, y: -20 };
  function drawNext(t: number) {
    const [sx, sy] = toS(NEXT.x, NEXT.y),
      z = view.z;
    if (!vis(sx, sy, 300 * z)) return;
    const pul = 0.75 + 0.25 * Math.sin(t * 2);
    glow(sx, sy, 110 * z * pul, [
      [0, "rgba(220,235,255,.5)"],
      [1, "rgba(220,235,255,0)"],
    ]);
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(sx, sy, 8 * z, 0, TAU);
    c.fill();
    c.setLineDash([3, 9]);
    c.strokeStyle = "rgba(255,255,255,.28)";
    c.lineWidth = 1;
    [90, 140, 190].forEach((r) => {
      c.beginPath();
      c.ellipse(sx, sy, r * z, r * 0.44 * z, 0, 0, TAU);
      c.stroke();
    });
    c.setLineDash([]);
    label(sx, sy - 110 * z, "Next system", "Yet to be explored", "#ffffff");
  }

  // ================= bottom sheet =================
  const sheet = $("sj-sheet"),
    sheetIn = $("sj-sheetIn");
  let sheetKey: string | null = null;
  function openSheet(html: string, key: string) {
    sheetIn.innerHTML = html;
    sheet.classList.add("on");
    root.classList.add("sheetOn");
    sheetKey = key;
    sheet.scrollTop = 0;
    applyVisitors();
  }
  function closeSheet() {
    sheet.classList.remove("on");
    root.classList.remove("sheetOn");
    sheetKey = null;
  }
  let visitors: number | null = null;
  const visitorsText = (n: number) => `🚀 ${n.toLocaleString("en-US")} explorer${n === 1 ? " has" : "s have"} visited this galaxy`;
  function applyVisitors() {
    root.querySelectorAll<HTMLElement>("[data-visitors]").forEach((el) => {
      el.hidden = visitors == null;
      if (visitors != null) el.textContent = visitorsText(visitors);
    });
  }
  const chip = (txt: string, col: string) => `<p class="chip" style="color:${col}"><i></i>${esc(txt)}</p>`;
  const X = `<button class="x" type="button" data-act="close" aria-label="Close">×</button>`;
  const linksHtml = (links?: { label: string; href: string }[]) =>
    links?.length ? `<div class="links">${links.map((l) => `<a href="${esc(l.href)}"${extLink(l.href)}>${esc(l.label)}</a>`).join("")}</div>` : "";
  const pilotHTML = () =>
    `${X}${chip("Pilot on board", "#ffc46b")}<h2>${esc(profile.firstName)} ${esc(profile.lastName)}</h2><p class="meta">${esc(profile.title)} · ${esc(
      profile.location,
    )}</p>${linksHtml(profile.links)}<dl><dt>Soccer</dt><dd>${esc(profile.crew.soccer)}</dd><dt>Films</dt><dd>${esc(profile.crew.films)}</dd><dt>Books</dt><dd>${esc(
      profile.crew.books,
    )}</dd></dl><p class="meta tip">One ring module is a football pitch. In Explore, tap the green module.</p><blockquote>"${esc(profile.quote.text)}"<small>${esc(
      profile.quote.by,
    )}</small></blockquote>`;
  const endHTML = () =>
    `${chip("Next system · yet to be explored", "#ffffff")}<h2>That was the 1-minute version.</h2><p class="meta">${esc(profile.openTo)} Send a signal and I'll reply.</p>
     <form class="sig" id="sj-sig"><input name="from_name" required autocomplete="name" placeholder="Your name" aria-label="Your name"><input name="from_email" type="email" required autocomplete="email" placeholder="Your email" aria-label="Your email"><textarea name="message" required rows="2" placeholder="Your message" aria-label="Your message"></textarea>
     <button class="btn gold" type="submit">Send a signal</button><p class="status" id="sj-sigStatus" aria-live="polite"></p></form>
     <div class="acts two"><button class="btn line" type="button" data-act="explore">Explore the rest</button><button class="btn line" type="button" data-act="replay">Replay</button></div>
     ${profile.resumeUrl ? `<a class="btn line wide" href="${esc(profile.resumeUrl)}" download>Download résumé</a>` : ""}${linksHtml(profile.links)}<p class="visitors" data-visitors hidden></p>`;

  on(sheet, "click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
    if (!b) return;
    const a = b.dataset.act;
    if (a === "close") {
      closeSheet();
      if (mode === "skim" && pausedBySheet) {
        pausedBySheet = false;
        setPause(false);
      }
    }
    if (a === "explore") startExplore();
    if (a === "replay") startSkim();
  });
  on(sheet, "submit", async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const st = sheet.querySelector<HTMLElement>("#sj-sigStatus")!;
    const fd = new FormData(form);
    const serviceId = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
      templateId = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
      publicKey = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;
    st.textContent = "Transmitting…";
    try {
      if (!serviceId || !templateId || !publicKey) throw new Error("EmailJS is not configured");
      await emailjs.send(
        serviceId,
        templateId,
        { from_name: String(fd.get("from_name") ?? ""), from_email: String(fd.get("from_email") ?? ""), message: String(fd.get("message") ?? "") },
        { publicKey },
      );
      st.textContent = "Signal received. Saurav will reply to your email.";
      form.reset();
    } catch (err) {
      console.error("Signal failed", err);
      st.textContent = "The signal didn't get through. Please try again, or reach out on LinkedIn.";
    }
  });

  // ================= modes =================
  type Mode = "home" | "skim" | "explore";
  let mode: Mode = "home",
    t = 0,
    paused = false,
    pausedBySheet = false;
  const home = $("sj-home"),
    topBar = $("sj-top"),
    skimProg = $("sj-skimProg"),
    found = $("sj-found"),
    pauseBtn = $("sj-pause"),
    stick = $("sj-stick"),
    knob = $("sj-knob"),
    radar = $<HTMLCanvasElement>("sj-radar"),
    hint = $("sj-hint"),
    nearBtn = $("sj-near");
  const show = (el: HTMLElement, v: boolean) => el.classList.toggle("hide", !v);
  function setMode(m: Mode) {
    mode = m;
    closeSheet();
    root.classList.toggle("ex", m === "explore");
    show(home, m === "home");
    show(topBar, m !== "home");
    show(skimProg, m === "skim");
    show(pauseBtn, m === "skim");
    show(found, m === "explore");
    show(stick, m === "explore");
    show(radar, m === "explore");
    show(hint, false);
    show(nearBtn, false);
    egg = null;
  }
  function setPause(p: boolean) {
    paused = p;
    pauseBtn.textContent = p ? "Play" : "Pause";
  }
  on($("sj-goSkim"), "click", () => startSkim());
  on($("sj-goExplore"), "click", () => startExplore());
  on($("sj-homeBtn"), "click", () => setMode("home"));
  on(pauseBtn, "click", () => setPause(!paused));

  // ================= Skim: the three jobs at a steady cruise =================
  const V = 170, // the cruise speed Saurav picked, in world units a second
    PT = 6, // seconds per highlight
    INTRO = 2.5;
  const SKIM = jobs.map((j, i) => {
    const w = makeSystem(j, j.skim, i + 1, 520 + i * 720, i % 2 ? -60 : 45);
    return w;
  });
  NEXT.x = SKIM[SKIM.length - 1].x + 700;
  const park = (j: WJob): Pt => ({ x: j.x - 30, y: j.y + j.R * 0.44 + 90 });
  interface SkimSeg {
    type: "travel" | "dwell" | "end";
    t0: number;
    t1: number;
    dur: number;
    from: Pt;
    to: Pt;
    ji: number;
  }
  const SEGS: SkimSeg[] = [];
  {
    let tt = 0;
    const add = (type: SkimSeg["type"], from: Pt, to: Pt, dur: number, ji = -1) => {
      SEGS.push({ type, from, to, dur, ji, t0: tt, t1: tt + dur });
      tt += dur;
    };
    let from: Pt = { x: -260, y: 30 };
    const fly = (to: Pt) => add("travel", from, to, (Math.hypot(to.x - from.x, to.y - from.y) / V) * 1.25);
    SKIM.forEach((j, i) => {
      const to = park(j);
      fly(to);
      add("dwell", to, to, INTRO + j.planets.length * PT, i);
      from = to;
    });
    const endAt = { x: NEXT.x - 60, y: NEXT.y + 170 };
    fly(endAt);
    add("end", endAt, endAt, 1e6);
  }
  const SKIM_END = SEGS[SEGS.length - 1].t0;
  interface SkimState {
    s: SkimSeg;
    ship: Pt;
    head: number;
    thrust: number;
    fit: number;
    loc: number;
    pIdx: number;
    tau: number;
  }
  function skimState(time: number): SkimState {
    const s = SEGS.find((x) => time < x.t1) ?? SEGS[SEGS.length - 1],
      u = clamp((time - s.t0) / s.dur, 0, 1);
    if (s.type === "travel") {
      const e = ease(u);
      return {
        s,
        ship: { x: lerp(s.from.x, s.to.x, e), y: lerp(s.from.y, s.to.y, e) - Math.sin(Math.PI * e) * 40 },
        head: Math.atan2(s.to.y - s.from.y, s.to.x - s.from.x),
        thrust: Math.sin(Math.PI * u),
        fit: 0,
        loc: 99,
        pIdx: -1,
        tau: -1,
      };
    }
    const loc = time - s.t0,
      ship = { x: s.to.x, y: s.to.y + Math.sin(time * 1.6) * 4 };
    if (s.type === "dwell") {
      const k = (loc - INTRO) / PT,
        n = SKIM[s.ji].planets.length;
      const pIdx = k >= 0 ? Math.min(n - 1, Math.floor(k)) : -1;
      return { s, ship, head: 0, thrust: 0.06, fit: smooth(loc / 1.2), loc, pIdx, tau: pIdx >= 0 ? ((loc - INTRO - pIdx * PT) * 4.4) / PT : -1 };
    }
    return { s, ship, head: 0, thrust: 0.06, fit: 1, loc, pIdx: -1, tau: -1 };
  }
  let lastCard: string | null = null,
    sheetTopS: number | null = null;
  function skimCard(st: SkimState) {
    const i = SEGS.indexOf(st.s);
    const key = st.s.type === "dwell" ? `job${st.s.ji}:${Math.max(0, st.pIdx)}` : st.s.type === "end" ? "end" : `go${i / 2}`;
    if (key === lastCard) return;
    lastCard = key;
    if (key === "end") return openSheet(endHTML(), key);
    if (st.s.type === "travel") {
      const j = SKIM[i / 2];
      return openSheet(
        j
          ? `${chip(`Next stop · job ${i / 2 + 1} of ${SKIM.length}`, "#ffc46b")}<h2>${esc(j.company)}</h2><p class="meta last">${esc(j.role)}<br>${esc(j.period)} · ${esc(j.place)}</p>`
          : `${chip("Next stop", "#ffffff")}<h2>Yet to be explored</h2><p class="meta last">Where the next job will be.</p>`,
        key,
      );
    }
    const j = SKIM[st.s.ji],
      k = Math.max(0, st.pIdx);
    openSheet(
      `${chip(`Job ${st.s.ji + 1} of ${SKIM.length}`, "#ffc46b")}<h2>${esc(j.company)}</h2><p class="meta">${esc(j.role)}<br>${esc(j.period)} · ${esc(j.place)}</p>
       <div class="hl"><em>Highlight ${k + 1} of ${j.planets.length}</em>${esc(j.planets[k].d)}</div>`,
      key,
    );
  }
  function startSkim() {
    setMode("skim");
    t = 0;
    lastCard = null;
    sheetTopS = null;
    setPause(false);
  }
  function renderSkim(tt: number) {
    const st = skimState(t);
    // frame the scene in the free space between the top bar and the bottom card
    const topB = topBar.getBoundingClientRect().bottom + 6,
      target = sheet.classList.contains("on") ? sheet.offsetTop - 6 : H;
    sheetTopS = sheetTopS == null ? target : sheetTopS + (target - sheetTopS) * 0.08;
    const ah = Math.max(120, sheetTopS - topB),
      cy = topB + ah / 2;
    const zb = S * (MOB ? 1.05 : 1.1);
    let zf = zb,
      fx = st.ship.x,
      fy = st.ship.y,
      off = 0;
    if (st.s.type === "dwell") {
      const j = SKIM[st.s.ji],
        top = j.y - j.R * 0.44,
        bot = st.s.to.y + 55;
      zf = Math.min((ah - 80) / (bot - top), (W * 0.9) / (2 * j.R + 60), zb * 1.5);
      fx = j.x;
      fy = (top + bot) / 2;
      off = 26;
    } else if (st.s.type === "end") {
      const top = NEXT.y - 90,
        bot = st.s.to.y + 55;
      zf = Math.min((ah - 60) / (bot - top), (W * 0.9) / 420, zb * 1.3);
      fx = NEXT.x - 20;
      fy = (top + bot) / 2;
      off = 22;
    }
    const f = st.fit;
    view.z = lerp(zb, zf, f);
    view.x = lerp(st.ship.x, fx, f);
    view.y = lerp(st.ship.y, fy, f);
    view.ox = W / 2;
    view.oy = cy + off * f;
    drawBG(tt);
    const cur = st.s.type === "dwell" ? st.s.ji : -1;
    SKIM.forEach((j, i) => {
      const passed = t >= SEGS[2 * i + 1].t1;
      drawSystem(j, tt, i === cur ? { local: st.loc, lit: st.pIdx, done: st.pIdx } : { done: passed ? 99 : -1 });
    });
    drawNext(tt);
    const [x, y] = toS(st.ship.x, st.ship.y);
    drawHalo(x, y, (st.s.type === "travel" ? 62 : 48) * view.z, st.head, tt, st.thrust, false);
    if (cur >= 0 && st.tau >= 0) {
      const q = SKIM[cur].pos?.[st.pIdx];
      if (q) trip(shipInfo.dock, { x: q.x, y: q.y, r: Math.max(6, q.p.size * view.z * 1.3) }, st.tau);
    }
    skimCard(st);
    Array.from(skimProg.children).forEach((sp, i) => {
      const a = SEGS[2 * i].t0,
        b = SEGS[2 * i + 1].t1;
      (sp.firstElementChild as HTMLElement).style.width = clamp((t - a) / (b - a), 0, 1) * 100 + "%";
    });
  }

  // ================= Explore: fly anywhere, everything scattered at random =================
  type Obj =
    | { type: "job"; j: WJob; r: number; name: string; x: number; y: number; found: boolean }
    | { type: "project"; p: WProject; r: number; name: string; x: number; y: number; found: boolean }
    | { type: "event"; e: WEvent; r: number; name: string; x: number; y: number; found: boolean };
  const OBJ: Obj[] = [
    ...jobs.map((j, i): Obj => ({ type: "job", j: makeSystem(j, j.achievements, i + 1, 0, 0), r: 0, name: j.company, x: 0, y: 0, found: false })),
    ...projects.map((p): Obj => ({ type: "project", p: { ...p, x: 0, y: 0 }, r: 200, name: p.name, x: 0, y: 0, found: false })),
    ...events.map((e): Obj => ({ type: "event", e: { ...e, x: 0, y: 0 }, r: e.kind === "hole" ? 220 : 170, name: e.title, x: 0, y: 0, found: false })),
  ];
  OBJ.forEach((o) => {
    if (o.type === "job") o.r = o.j.R + 40;
  });
  const WORLD_R = 1500;
  function scatter() {
    OBJ.forEach((o, i) => {
      let x = 0,
        y = 0;
      for (let tries = 0; tries < 400; tries++) {
        const a = Math.random() * TAU,
          d = 480 + Math.sqrt(Math.random()) * WORLD_R;
        x = Math.cos(a) * d;
        y = Math.sin(a) * d * 0.8;
        const gap = tries < 250 ? 200 : 120;
        if (OBJ.slice(0, i).every((q) => Math.hypot(q.x - x, q.y - y) > q.r + o.r + gap)) break;
      }
      o.x = x;
      o.y = y;
      o.found = false;
      const inner = o.type === "job" ? o.j : o.type === "project" ? o.p : o.e;
      inner.x = x;
      inner.y = y;
    });
  }
  const ship = { x: 0, y: 0, vx: 0, vy: 0, head: -Math.PI / 2 };
  const joy = { x: 0, y: 0, active: false };
  const keys: Record<string, boolean> = {};
  let nearObj: Obj | null = null,
    foundN = 0,
    hintT = 0,
    shuttle: { job: WJob; idx: number; start: number; shown: boolean } | null = null;
  const updFound = () => (found.textContent = `Found ${foundN} of ${OBJ.length}`);
  function startExplore() {
    setMode("explore");
    scatter();
    Object.assign(ship, { x: 0, y: 0, vx: 0, vy: 0, head: -Math.PI / 2 });
    foundN = 0;
    nearObj = null;
    shuttle = null;
    updFound();
    show(hint, true);
    hint.style.opacity = "1";
    hintT = performance.now();
  }
  const setKnob = () => (knob.style.transform = `translate(${joy.x * 40}px,${joy.y * 40}px)`);
  function joyMove(e: PointerEvent) {
    const r = stick.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / 50,
      dy = (e.clientY - (r.top + r.height / 2)) / 50;
    const d = Math.hypot(dx, dy);
    if (d > 1) {
      dx /= d;
      dy /= d;
    }
    joy.x = dx;
    joy.y = dy;
    setKnob();
  }
  const stickOn = <K extends keyof HTMLElementEventMap>(ev: K, fn: (e: HTMLElementEventMap[K]) => void) =>
    stick.addEventListener(ev, fn as EventListener, { signal: ac.signal });
  stickOn("pointerdown", (e) => {
    stick.setPointerCapture(e.pointerId);
    joy.active = true;
    joyMove(e);
  });
  stickOn("pointermove", (e) => joy.active && joyMove(e));
  const joyEnd = () => {
    joy.active = false;
    joy.x = joy.y = 0;
    setKnob();
  };
  stickOn("pointerup", joyEnd);
  stickOn("pointercancel", joyEnd);
  on(window, "keydown", (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === "Escape") closeSheet();
  });
  on(window, "keyup", (e) => (keys[e.key.toLowerCase()] = false));

  const CATCOL = { extra: ["Activity", "#ff9fb8"], edu: ["Degree", "#9be3b0"], spirit: ["Spiritual", "#c3a8ff"] } as const;
  function objCard(o: Obj) {
    if (o.type === "job") {
      const j = o.j;
      return `${X}${chip("Job · " + j.place, "#ffc46b")}<h2>${esc(j.company)}</h2><p class="meta">${esc(j.role)}<br>${esc(j.period)}</p><div class="hl"><em>${j.planets.length} planet${
        j.planets.length > 1 ? "s" : ""
      }</em>Tap a planet to send a shuttle for its story.</div>`;
    }
    if (o.type === "project") {
      const p = o.p;
      return `${X}${chip("Project" + (p.when ? " · " + p.when : ""), "#5ee0ff")}<h2>${esc(p.name)}</h2><p class="meta">${esc(p.subtitle)}</p><ul>${p.points
        .slice(0, 2)
        .map((x) => `<li>${esc(x)}</li>`)
        .join("")}</ul>${linksHtml(p.links)}`;
    }
    const e = o.e,
      [cat, col] = CATCOL[e.category];
    return `${X}${chip(cat + " · " + e.tag.split(" · ")[0], col)}<h2>${esc(e.title)}</h2><p class="meta">${esc(e.org)}</p><p class="txt">${esc(e.text)}</p>${
      e.kind === "hole" ? `<blockquote>"${esc(profile.quote.text)}"<small>${esc(profile.quote.by)}</small></blockquote>` : ""
    }`;
  }
  const planetCard = (j: WJob, i: number) => {
    const p = j.planets[i];
    return `${X}${chip(`${j.company} · planet ${i + 1} of ${j.planets.length}`, "#ffc46b")}<h2>${esc(p.t)}</h2><p class="txt">${esc(p.d)}</p>${
      p.moons.length ? `<p class="meta">Tools: ${esc(p.moons.join(", "))}</p>` : ""
    }`;
  };
  function markFound(o: Obj) {
    if (!o.found) {
      o.found = true;
      foundN++;
      updFound();
    }
  }
  function openObj(o: Obj) {
    markFound(o);
    openSheet(objCard(o), "obj:" + OBJ.indexOf(o));
  }
  on(nearBtn, "click", () => nearObj && openObj(nearObj));

  function stepExplore(dt: number) {
    let ix = joy.x,
      iy = joy.y;
    if (keys["arrowleft"] || keys["a"]) ix = -1;
    if (keys["arrowright"] || keys["d"]) ix = 1;
    if (keys["arrowup"] || keys["w"]) iy = -1;
    if (keys["arrowdown"] || keys["s"]) iy = 1;
    const MAXV = 300,
      k = 1 - Math.exp(-dt * 2.2);
    ship.vx += (ix * MAXV - ship.vx) * k;
    ship.vy += (iy * MAXV - ship.vy) * k;
    ship.x = clamp(ship.x + ship.vx * dt, -2400, 2400);
    ship.y = clamp(ship.y + ship.vy * dt, -2400, 2400);
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 20) {
      let d = Math.atan2(ship.vy, ship.vx) - ship.head;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      ship.head += d * Math.min(1, dt * 4);
    }
    if (sp > 30 && hint.style.opacity === "1" && performance.now() - hintT > 1500) {
      hint.style.opacity = "0";
      setTimeout(() => show(hint, false), 600);
    }
    let best: Obj | null = null,
      bd = 1e9;
    OBJ.forEach((o) => {
      const d = Math.hypot(o.x - ship.x, o.y - ship.y) - o.r;
      if (d < 160 && d < bd) {
        bd = d;
        best = o;
      }
    });
    if (best !== nearObj) {
      if (!best && sheetKey?.startsWith("obj:")) closeSheet();
      nearObj = best;
      const nb = best as Obj | null;
      if (nb) {
        nearBtn.textContent = "Open " + nb.name;
        show(nearBtn, true);
        if (!nb.found) openObj(nb);
      } else show(nearBtn, false);
    }
    return sp;
  }
  function renderExplore(tt: number, dt: number) {
    const sp = stepExplore(dt);
    const z = S * (MOB ? 0.62 : 0.75) * (1 - Math.min(0.18, (sp / 300) * 0.18));
    view.z = lerp(view.z, z, Math.min(1, dt * 3));
    view.x = ship.x + ship.vx * 0.35;
    view.y = ship.y + ship.vy * 0.35;
    view.ox = W / 2;
    view.oy = H * (MOB ? 0.34 : 0.45);
    drawBG(tt);
    OBJ.forEach((o) => {
      if (o.type === "job") drawSystem(o.j, tt, { lit: shuttle?.job === o.j ? shuttle.idx : -1 });
      else {
        if (o.type === "project") drawProject(o.p, tt);
        else drawEvent(o.e, tt);
        const [sx, sy] = toS(o.x, o.y);
        if (o.found && vis(sx, sy, 40)) small(sx, sy + o.r * view.z * 0.55, "✓ found", "rgba(156,240,176,.9)", 12);
        hits.push({ type: "obj", o, x: sx, y: sy, r: Math.max(46, o.r * view.z * 0.5) });
      }
    });
    const [x, y] = toS(ship.x, ship.y);
    drawHalo(x, y, 60 * view.z, ship.head, tt, Math.min(1, sp / 300), false);
    if (shuttle) {
      const q = shuttle.job.pos?.[shuttle.idx],
        tau = ((performance.now() - shuttle.start) / 1000) * 1.6;
      if (q && tau < 4.4) trip(shipInfo.dock, { x: q.x, y: q.y, r: Math.max(6, q.p.size * view.z * 1.3) }, tau);
      if (tau >= 1.9 && !shuttle.shown) {
        shuttle.shown = true;
        openSheet(planetCard(shuttle.job, shuttle.idx), "planet");
      }
      if (tau >= 4.4) shuttle = null;
    }
    drawRadar();
  }
  const rc = radar.getContext("2d")!;
  function drawRadar() {
    const sc = 96 / 2300;
    rc.clearRect(0, 0, 192, 192);
    rc.save();
    rc.translate(96, 96);
    rc.strokeStyle = "rgba(255,255,255,.12)";
    rc.beginPath();
    rc.arc(0, 0, 48, 0, TAU);
    rc.stroke();
    OBJ.forEach((o) => {
      const dx = (o.x - ship.x) * sc,
        dy = (o.y - ship.y) * sc,
        d = Math.hypot(dx, dy),
        k = d > 88 ? 88 / d : 1;
      rc.fillStyle = o.found ? "rgba(156,240,176,.8)" : o.type === "job" ? "#ffc46b" : o.type === "project" ? "#5ee0ff" : "#ff9fb8";
      rc.beginPath();
      rc.arc(dx * k, dy * k, o.found ? 3 : 5, 0, TAU);
      rc.fill();
    });
    rc.rotate(ship.head);
    rc.fillStyle = "#fff";
    rc.beginPath();
    rc.moveTo(9, 0);
    rc.lineTo(-6, -6);
    rc.lineTo(-6, 6);
    rc.fill();
    rc.restore();
  }

  // ================= taps on the scene =================
  on(cv, "click", (e) => {
    const x = e.clientX,
      y = e.clientY;
    const near = (h: Hit) => Math.hypot(h.x - x, h.y - y) < h.r;
    const h = hits.find((q) => q.type === "pitch" && near(q)) ?? [...hits].reverse().find(near);
    if (!h) return;
    if (h.type === "pitch" && mode === "explore") {
      if (!egg) startEgg();
      return;
    }
    if (h.type === "ship" || h.type === "pitch") {
      if (mode === "skim" && !paused) {
        pausedBySheet = true;
        setPause(true);
      }
      openSheet(pilotHTML(), "pilot");
      lastCard = "pilot";
      return;
    }
    if (mode !== "explore") return;
    if (h.type === "planet") {
      if (!shuttle) {
        shuttle = { job: h.job, idx: h.idx, start: performance.now(), shown: false };
        const o = OBJ.find((q) => q.type === "job" && q.j === h.job);
        if (o) markFound(o);
      }
    } else if (h.type === "obj") openObj(h.o);
  });

  // ================= home: just the ship =================
  function renderHome(tt: number) {
    view.z = S;
    view.x = 0;
    view.y = 0;
    view.ox = W / 2;
    view.oy = H * (MOB ? 0.34 : 0.38);
    drawBG(tt);
    drawHalo(W / 2 + Math.sin(tt * 0.25) * 6, view.oy + Math.sin(tt * 0.8) * 6, Math.min(W, H) * (MOB ? 0.27 : 0.2), -Math.PI / 2 + 0.25, tt, 0.15, false);
  }

  // ================= loop =================
  let last = performance.now(),
    raf = 0;
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const tt = now / 1000;
    hits = [];
    if (mode === "home") renderHome(tt);
    else if (mode === "skim") {
      if (!paused) t = Math.min(t + dt, SKIM_END + 2);
      renderSkim(tt);
    } else {
      renderExplore(tt, dt);
      if (egg) drawEgg(now);
    }
    raf = requestAnimationFrame(frame);
  }
  setMode("home");
  raf = requestAnimationFrame(frame);

  // test hooks for automated screenshots: add ?journeytest to the URL
  if (location.search.includes("journeytest")) {
    (window as unknown as { __journey: unknown }).__journey = {
      skim: (s: number) => {
        startSkim();
        t = s;
        setPause(true);
      },
      skimEnd: SKIM_END,
      segs: SEGS.map((s) => [s.type, s.t0, s.dur]),
      explore: startExplore,
      fly: (x: number, y: number) => Object.assign(ship, { x, y }),
      objs: () => OBJ.map((o) => ({ n: o.name, x: o.x, y: o.y, r: o.r })),
      joy: (x: number, y: number) => Object.assign(joy, { x, y }),
      egg: startEgg,
      pitch: () => shipInfo.pitch,
      planets: () => hits.filter((h) => h.type === "planet").map((h) => ({ x: h.x, y: h.y })),
    };
  }

  return {
    destroy() {
      cancelAnimationFrame(raf);
      ac.abort();
    },
    setVisitors(n) {
      visitors = n;
      applyVisitors();
    },
  };
}
