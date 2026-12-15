// The space journey: a 2D canvas scene plus the overlay panels around it.
// React renders the static markup (see Journey.tsx); this module animates it.
import emailjs from "@emailjs/browser";
import { profile, voyage } from "@/content/journey";
import {
  buildTimeline,
  buildWorld,
  ease,
  eAt,
  lerp,
  pathAt,
  smooth,
  type PlanetPos,
  type Pt,
  type Seg,
  type WEvent,
  type WJob,
  type WProject,
} from "./world";

const TAU = Math.PI * 2;
const KIND: Record<string, string> = {
  rocky: "Rocky world",
  gas: "Ringed gas giant",
  ice: "Ice world",
  lava: "Lava world",
  ocean: "Ocean world",
  desert: "Desert world",
};
const CAT = {
  job: ["Professional · Job", "#ffc46b"],
  project: ["Project", "#5ee0ff"],
  building: ["Project · In progress", "#ffb38a"],
  extra: ["Extracurricular", "#ff9fb8"],
  edu: ["Education", "#9be3b0"],
  spirit: ["Spiritual", "#b79cff"],
} as const;
const STAR: Record<string, [string, string, string]> = {
  orange: ["#fff1d6", "#ff9a4d", "255,140,60"],
  yellow: ["#fffbe8", "#ffd66b", "255,200,90"],
  white: ["#ffffff", "#fff1d0", "255,240,210"],
  blue: ["#ffffff", "#a9d4ff", "120,180,255"],
};

const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
const extLink = (href: string) => (/^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "");

interface State {
  scene: "leave" | "milky" | "arrive" | "howto" | "world";
  u: number;
  seg: Seg;
  card: string | null;
  ship: Pt;
  head: number;
  thrust: number;
  cam: Pt;
  zoom: number;
  fit: number;
  pIdx: number;
  tau: number;
  local: number;
  hole: number;
}
type Hit =
  | { type: "planet"; x: number; y: number; r: number; job: WJob; idx: number }
  | { type: "project"; x: number; y: number; r: number; p: WProject }
  | { type: "ship" | "pitch"; x: number; y: number; r: number };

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

  // ================= world & timeline =================
  const WORLD = buildWorld();
  const TL = buildTimeline(WORLD);
  const { segs, T: TOTAL, ticks, stops: STOPS } = TL;
  const UNCH = WORLD.unch;
  const ROUTE: Pt[] = [];
  segs.forEach((s) => {
    if (s.type === "travel") {
      const p0 = s.pts!;
      for (let i = 0; i <= 24; i++) {
        const p = pathAt(p0, i / 24);
        ROUTE.push({ x: p.x, y: p.y * 0.5 + (p0[0].y + p0[p0.length - 1].y) * 0.25 });
      }
    }
  });
  const segAt = (t: number) => {
    for (const s of segs) if (t < s.t1) return s;
    return segs[segs.length - 1];
  };

  function state(t: number): State {
    t = Math.max(0, Math.min(TOTAL - 0.001, t));
    const s = segAt(t),
      u = (t - s.t0) / s.dur;
    const base = { u, seg: s, ship: { x: 0, y: 0 }, head: 0, thrust: 0, cam: { x: 0, y: 0 }, zoom: 1, fit: 0, pIdx: -1, tau: -1, local: 0, hole: 0 };
    if (s.type === "scene") return { ...base, scene: s.scene!, card: s.card };
    if (s.type === "travel") {
      const e = eAt(s, u),
        p = pathAt(s.pts!, e),
        q = pathAt(s.pts!, Math.min(1, e + 0.006)),
        b = pathAt(s.pts!, Math.max(0, e - 0.006));
      let card: string | null = null,
        hole = 0;
      const cam = { x: p.x, y: p.y };
      for (const w of s.wins!) {
        if (e >= w.a && e <= w.b) card = w.card;
        if (w.pos) {
          const k = 0.55 * smooth((e - w.a) / 0.06) * smooth((w.b - e) / 0.06);
          cam.x += (w.pos.x - p.x) * k;
          cam.y += (w.pos.y - p.y) * k;
          if (w.pos.hole) hole = Math.max(hole, k / 0.55);
        }
      }
      return {
        ...base,
        scene: "world",
        card,
        ship: p,
        head: Math.atan2(q.y - b.y, q.x - b.x),
        thrust: Math.min(1, Math.sin(Math.PI * u) * 1.4),
        cam,
        zoom: 1 - 0.42 * Math.sin(Math.PI * u),
        hole,
      };
    }
    const env = smooth(u / 0.1) * (s.end ? 1 : smooth((1 - u) / 0.1)),
      envIn = s.end ? smooth(u / 0.3) : env;
    const ship = { x: s.at!.x, y: s.at!.y + Math.sin(t * 1.6) * 4 };
    let pIdx = -1,
      tau = -1;
    if (s.job) {
      const k = (t - s.t0 - s.intro!) / s.pt!;
      if (k >= 0) {
        pIdx = Math.min(s.job.planets.length - 1, Math.floor(k));
        tau = ((t - s.t0 - s.intro!) - pIdx * s.pt!) * (4.4 / s.pt!);
      }
    }
    return {
      ...base,
      scene: "world",
      card: s.card,
      ship,
      head: s.head || 0,
      thrust: 0.06,
      cam: { x: lerp(ship.x, s.center!.x, envIn), y: lerp(ship.y, s.center!.y, envIn) },
      fit: envIn,
      pIdx,
      tau,
      local: t - s.t0,
    };
  }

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
    S = MOB ? Math.min(W / 620, H / 900) : Math.min(W / 1000, H / 760);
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
  const NEB_COLS = ["90,60,170", "30,90,150", "130,50,120", "70,40,140", "40,80,160", "60,60,120"];
  const nebulae = Array.from({ length: Math.ceil(WORLD.length / 2600) + 1 }, (_, i) => ({
    x: 1200 + i * 2600,
    y: i % 2 ? 450 : -650,
    r: 900 + (i % 3) * 120,
    c: NEB_COLS[i % NEB_COLS.length],
  }));

  function makeGalaxy(cols: string[], arms: number, seedv: number) {
    const g = document.createElement("canvas");
    g.width = g.height = 640;
    const x = g.getContext("2d")!;
    seed = seedv;
    const core = x.createRadialGradient(320, 320, 0, 320, 320, 150);
    core.addColorStop(0, cols[0]);
    core.addColorStop(0.3, cols[1]);
    core.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = core;
    x.fillRect(0, 0, 640, 640);
    for (let i = 0; i < 5200; i++) {
      const arm = i % arms,
        r = Math.pow(rnd(), 0.6) * 290,
        a = (arm * TAU) / arms + r * 0.022 + (rnd() - 0.5) * (0.9 - r / 400);
      const px = 320 + Math.cos(a) * r + (rnd() - 0.5) * 14,
        py = 320 + Math.sin(a) * r * 0.92 + (rnd() - 0.5) * 14;
      x.globalAlpha = 0.25 + rnd() * 0.6;
      x.fillStyle = rnd() < 0.2 ? cols[2] : rnd() < 0.5 ? "#ffffff" : cols[3];
      const sz = rnd() < 0.05 ? 2 : 1;
      x.fillRect(px, py, sz, sz);
    }
    x.globalAlpha = 1;
    return g;
  }
  const MILKY = makeGalaxy(["rgba(255,240,210,.95)", "rgba(255,190,120,.35)", "#ffd9a8", "#bcd4ff"], 2, 5);
  const NEWGAL = makeGalaxy(["rgba(240,230,255,.95)", "rgba(170,120,255,.35)", "#d6b8ff", "#9ff0ff"], 3, 9);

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
  function drawBG(t: number) {
    c.fillStyle = "#03040a";
    c.fillRect(0, 0, W, H);
    const gx = (-4000 - view.x) * view.z * 0.12 + view.ox,
      gy = (2600 - view.y) * view.z * 0.12 + view.oy;
    glow(gx, gy, Math.max(W, H) * 0.9, [
      [0, "rgba(200,170,255,.20)"],
      [0.4, "rgba(120,90,200,.08)"],
      [1, "rgba(0,0,0,0)"],
    ]);
    for (const n of nebulae) {
      const sx = (n.x - view.x) * view.z * 0.45 + view.ox,
        sy = (n.y - view.y) * view.z * 0.45 + view.oy,
        r = n.r * view.z * 0.8;
      if (!vis(sx, sy, r)) continue;
      glow(sx, sy, r, [
        [0, `rgba(${n.c},.15)`],
        [1, `rgba(${n.c},0)`],
      ]);
    }
    stars(t, view.x * view.z, view.y * view.z, 0);
  }
  function drawArm() {
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    (
      [
        [420, "rgba(150,120,230,.03)"],
        [200, "rgba(190,170,255,.03)"],
      ] as [number, string][]
    ).forEach(([wd, col]) => {
      c.strokeStyle = col;
      c.lineWidth = wd * view.z;
      c.beginPath();
      ROUTE.forEach((p, i) => {
        const [x, y] = toS(p.x, p.y);
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
      c.stroke();
    });
    c.restore();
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

  let hits: Hit[] = [];
  let manual: { job: WJob; idx: number; start: number; was: boolean } | null = null;

  function drawJob(j: WJob, t: number, st: State) {
    const [sx, sy] = toS(j.x, j.y),
      z = view.z,
      reach = (j.R + 120) * z;
    if (!vis(sx, sy, reach)) {
      j.pos = undefined;
      return;
    }
    const active = st.seg.job === j,
      loc = active ? st.local : 99;
    const draw = Math.min(1, loc / 1.6),
      flare = 1 + Math.max(0, 1 - loc / 1.3) * 1.6;
    for (const p of j.planets) {
      c.strokeStyle = "rgba(255,220,170,.12)";
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(sx, sy, p.r * z, p.r * 0.44 * z, 0, 0, TAU);
      c.stroke();
      if (active && draw < 1) {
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
    const drawP = (o: PlanetPos) => {
      const r = Math.max(4, o.p.size * z * 1.25),
        lit = (active && o.i === st.pIdx) || (!!manual && manual.job === j && manual.idx === o.i),
        done = active && o.i < st.pIdx;
      const pop = active ? smooth((loc - 0.5 - o.i * 0.18) / 0.5) : 1;
      if (pop <= 0) return;
      c.globalAlpha = pop;
      if (lit)
        glow(o.x, o.y, r * 3.6, [
          [0, "rgba(255,196,107,.4)"],
          [1, "rgba(255,196,107,0)"],
        ]);
      planet(o.x, o.y, r, o.p.kind, sx, sy, t);
      o.p.moons.forEach((m, k) => {
        const R = r * (1.8 + k * 0.5),
          a = t * (0.8 - k * 0.15) + k * 2.1 + o.i;
        const mx = o.x + Math.cos(a) * R,
          my = o.y + Math.sin(a) * R * 0.45;
        c.strokeStyle = "rgba(255,255,255,.07)";
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(o.x, o.y, R, R * 0.45, 0, 0, TAU);
        c.stroke();
        c.fillStyle = "#d8dce6";
        c.beginPath();
        c.arc(mx, my, Math.max(1.8, r * 0.17), 0, TAU);
        c.fill();
        if (z * S > 0.45 || lit) small(mx, my - 9, m, "#9ff0ff", 11);
      });
      if (lit) {
        c.strokeStyle = "#ffc46b";
        c.lineWidth = 2;
        c.beginPath();
        c.arc(o.x, o.y, r + 6, 0, TAU);
        c.stroke();
      } else if (done) {
        c.strokeStyle = "rgba(255,196,107,.45)";
        c.lineWidth = 1;
        c.beginPath();
        c.arc(o.x, o.y, r + 4, 0, TAU);
        c.stroke();
      }
      c.globalAlpha = 1;
      hits.push({ type: "planet", x: o.x, y: o.y, r: Math.max(22, r + 8), job: j, idx: o.i });
    };
    pos.filter((o) => o.back).forEach(drawP);
    drawStar(sx, sy, j.sr * z * 1.2, j.star, flare);
    pos.filter((o) => !o.back).forEach(drawP);
    const yy = j.period.replace(/[A-Z][a-z]{2} /g, "").split(" – "),
      years = yy[0] === yy[1] ? yy[0] : yy.join(" – ");
    label(sx, sy - j.R * 0.44 * z - 30, j.company, "Job · " + years, "#ffd89a");
  }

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

  // ================= events =================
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
  function drawUncharted(t: number) {
    const [sx, sy] = toS(UNCH.x, UNCH.y),
      z = view.z;
    if (!vis(sx, sy, 400 * z)) return;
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
    [90, 140, 190, 240].forEach((r) => {
      c.beginPath();
      c.ellipse(sx, sy, r * z, r * 0.44 * z, 0, 0, TAU);
      c.stroke();
    });
    c.setLineDash([]);
    label(sx, sy - 130 * z, "Next system", "Yet to be explored", "#ffffff");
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

  // ================= Earth and the opening =================
  const INDIA = [[-0.05, -0.45], [0.12, -0.38], [0.18, -0.26], [0.38, -0.22], [0.46, -0.12], [0.33, -0.08], [0.28, 0], [0.21, 0.05], [0.12, 0.18], [0.03, 0.42], [-0.05, 0.25], [-0.12, 0.05], [-0.26, -0.02], [-0.19, -0.15], [-0.21, -0.3]];
  const ASIA = [[-0.4, -1], [1, -1], [1, -0.4], [0.75, -0.3], [0.48, -0.16], [0.38, -0.24], [0.18, -0.28], [-0.05, -0.47], [-0.25, -0.32], [-0.32, -0.38], [-0.55, -0.3]];
  const ARABIA = [[-0.85, -0.3], [-0.5, -0.24], [-0.4, 0.02], [-0.56, 0.14], [-0.75, 0.02], [-1, -0.1]];
  const SEA = [[0.55, 0.02], [0.75, -0.05], [0.85, 0.2], [0.7, 0.35], [0.6, 0.18]];
  function drawEarth(x: number, y: number, r: number, t: number) {
    glow(x, y, r * 1.35, [
      [0.7, "rgba(90,170,255,.35)"],
      [1, "rgba(90,170,255,0)"],
    ]);
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, "#4a9be8");
    g.addColorStop(0.7, "#1d4f9a");
    g.addColorStop(1, "#0b2550");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.clip();
    const land = (pts: number[][], col: string) => {
      c.fillStyle = col;
      c.beginPath();
      pts.forEach(([a, b], i) => (i ? c.lineTo(x + a * r, y + b * r) : c.moveTo(x + a * r, y + b * r)));
      c.closePath();
      c.fill();
    };
    land(ASIA, "#557a45");
    land(ARABIA, "#c8a56a");
    land(SEA, "#5f8a48");
    land(INDIA, "#7ea155");
    c.fillStyle = "#eef3f8";
    c.beginPath();
    c.moveTo(x - 0.3 * r, y - 0.36 * r);
    c.lineTo(x + 0.4 * r, y - 0.24 * r);
    c.lineTo(x + 0.35 * r, y - 0.3 * r);
    c.lineTo(x - 0.2 * r, y - 0.42 * r);
    c.closePath();
    c.globalAlpha = 0.6;
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = "#7ea155";
    c.beginPath();
    c.ellipse(x + 0.09 * r, y + 0.5 * r, 0.035 * r, 0.055 * r, 0, 0, TAU);
    c.fill();
    for (let k = 0; k < 7; k++) {
      const cx2 = x + ((((k * 0.37 + t * 0.006) % 1.4) - 0.7) * r * 1.6),
        cy2 = y + (((k * 0.29) % 1) - 0.5) * r * 1.5;
      c.fillStyle = "rgba(255,255,255,.35)";
      c.beginPath();
      c.ellipse(cx2, cy2, r * 0.22, r * 0.05, -0.2, 0, TAU);
      c.fill();
    }
    const sh = c.createLinearGradient(x - r, y - r * 0.4, x + r, y + r * 0.4);
    sh.addColorStop(0, "rgba(0,0,10,0)");
    sh.addColorStop(0.62, "rgba(0,0,10,.05)");
    sh.addColorStop(1, "rgba(0,0,12,.82)");
    c.fillStyle = sh;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore();
    c.strokeStyle = "rgba(150,210,255,.5)";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, r, Math.PI * 0.7, Math.PI * 1.75);
    c.stroke();
  }
  let homeA0 = 0;
  function drawHome(t: number, depart: number) {
    c.fillStyle = "#03040a";
    c.fillRect(0, 0, W, H);
    stars(t, t * 4, 0, depart * 4);
    glow(W * 0.1, H * 0.15, Math.max(W, H) * 0.5, [
      [0, "rgba(255,230,190,.12)"],
      [1, "rgba(0,0,0,0)"],
    ]);
    const ex = MOB ? W * 0.46 : W * 0.29,
      ey = MOB ? H * 0.3 : H * 0.52,
      R0 = MOB ? Math.min(W * 0.3, H * 0.17) : Math.min(W * 0.2, H * 0.3);
    const er = R0 * (1 - 0.78 * ease(Math.min(1, depart * 1.1)));
    const a = homeA0 + (depart ? 0 : t * 0.32),
      ox = Math.min(er * 1.5, MOB ? W * 0.4 : W * 0.24),
      oy = er * 0.42;
    let sx = ex + Math.cos(a) * ox,
      sy = ey + Math.sin(a) * oy - er * 0.12;
    const size = Math.max(22, R0 * 0.3) * (1 - 0.35 * depart);
    if (depart > 0) {
      const u = ease(depart);
      sx = lerp(sx, W * (MOB ? 0.7 : 0.82), u);
      sy = lerp(sy, H * (MOB ? 0.18 : 0.3), u);
    }
    const behind = depart === 0 && Math.sin(a) < 0;
    const head = depart > 0 ? -0.5 : a + Math.PI / 2;
    if (behind) drawHalo(sx, sy, size * 0.85, head, t, 0.05, false);
    drawEarth(ex, ey, er, t);
    if (!behind) drawHalo(sx, sy, size, head, t, depart > 0 ? 1 : 0.05, false);
    if (depart === 0) small(sx, sy + size * 1.3 + 8, "Tap the ship", "#ffc46b", 12);
    if (depart < 0.6) {
      c.globalAlpha = 1 - depart / 0.6;
      small(ex, ey + er + (MOB ? 18 : 26), "Earth · Milky Way galaxy", "#bcd8ff", MOB ? 12 : 14);
      c.globalAlpha = 1;
    }
  }
  function drawMilky(t: number, u: number) {
    c.fillStyle = "#03040a";
    c.fillRect(0, 0, W, H);
    stars(t, u * 900, 0, 1.5);
    const k = (lerp(1.5, 0.12, ease(u)) * Math.min(W, H)) / 640;
    c.save();
    c.translate(W * 0.42, H * 0.5);
    c.rotate(-0.5 + t * 0.03);
    c.scale(k, k * 0.55);
    c.globalAlpha = 1 - smooth((u - 0.75) / 0.25) * 0.6;
    c.drawImage(MILKY, -320, -320);
    c.restore();
    c.globalAlpha = 1;
    const a = -0.5 + t * 0.03,
      ex = W * 0.42 + (Math.cos(a) * 150 - Math.sin(a) * 60 * 0.55) * k,
      ey = H * 0.5 + (Math.sin(a) * 150 + Math.cos(a) * 60 * 0.55) * k;
    c.fillStyle = "#5ab0ff";
    c.beginPath();
    c.arc(ex, ey, 4, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(90,176,255,.8)";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(ex, ey, 9 + 3 * Math.sin(t * 4), 0, TAU);
    c.stroke();
    small(ex, ey - 18, "Earth is here", "#9fd0ff", 12);
    small(W * 0.42, Math.min(H - 40, H * 0.5 + Math.min(W, H) * 0.3 * lerp(1.5, 0.12, ease(u)) + 24), "The Milky Way · our home galaxy", "#cfe4ff", 14);
    drawHalo(W * (MOB ? 0.62 : 0.72), H * (MOB ? 0.3 : 0.42), Math.max(22, Math.min(W, H) * 0.07), -0.35, t, 1, false);
  }
  function drawArrive(t: number, u: number) {
    c.fillStyle = "#03040a";
    c.fillRect(0, 0, W, H);
    stars(t, u * 1400, 0, 2);
    const k = (lerp(0.06, 3.2, u * u) * Math.min(W, H)) / 640;
    c.save();
    c.translate(W * 0.5, H * 0.5);
    c.rotate(0.3 + t * 0.04);
    c.scale(k, k * 0.6);
    c.drawImage(NEWGAL, -320, -320);
    c.restore();
    const gr = (Math.min(W, H) * 0.32 * lerp(0.06, 3.2, u * u)) / 1.2;
    small(W * 0.5, MOB ? Math.min(H * 0.78, H * 0.5 + gr + 24) : H * 0.5 - gr - 24, "Andromeda galaxy", "#e0d0ff", 16);
    drawHalo(W * 0.5, H * (MOB ? 0.32 : 0.5), Math.max(22, Math.min(W, H) * 0.07) * (1 - 0.3 * u), -0.1, t, 1, false);
    if (u > 0.78) {
      c.fillStyle = `rgba(3,4,10,${smooth((u - 0.78) / 0.22)})`;
      c.fillRect(0, 0, W, H);
    }
  }

  // ================= cards =================
  const card = $("sj-card");
  let visitors: number | null = null;
  const visitorsText = (n: number) => `🚀 ${n.toLocaleString("en-US")} explorer${n === 1 ? " has" : "s have"} visited this galaxy`;
  function applyVisitors() {
    root.querySelectorAll<HTMLElement>("[data-visitors]").forEach((el) => {
      el.hidden = visitors == null;
      if (visitors != null) el.textContent = visitorsText(visitors);
    });
  }
  const chip = (k: keyof typeof CAT) => `<p class="cat" style="color:${CAT[k][1]}"><i style="background:${CAT[k][1]}"></i>${CAT[k][0]}</p>`;
  const linksHtml = (links?: { label: string; href: string }[]) =>
    links?.length ? `<div class="links">${links.map((l) => `<a href="${esc(l.href)}"${extLink(l.href)}>${esc(l.label)}</a>`).join("")}</div>` : "";
  const CARDS: Record<string, string> = {
    leave: `<p class="kick k-n">Step 1 of 3 · Leaving Earth</p><h2>Leaving home</h2><p class="role">Earth, with India in view, is in our home galaxy, the Milky Way.</p>`,
    milky: `<p class="kick k-n">Step 2 of 3 · Leaving the Milky Way</p><h2>Goodbye, Milky Way</h2><p class="role">Earth stays behind in the Milky Way. The ship crosses to another galaxy, Andromeda, where the whole journey happens.</p>`,
    arrive: `<p class="kick k-n">Step 3 of 3 · Entering Andromeda</p><h2>Welcome to Andromeda</h2><p class="role">Every system on this spiral arm is a chapter of the career, in time order. Earth is far behind, back in the Milky Way.</p>`,
    end: `<p class="kick">Next destination</p><h2>Yet to be explored</h2><p class="role">Empty orbits, waiting for their first planet. ${esc(profile.openTo)}</p>
     <p class="visitors" data-visitors hidden></p>
     <div class="row2"><button class="btn" data-act="home" type="button">Return to Earth</button>${
       profile.resumeUrl ? `<a class="btn alt" href="${esc(profile.resumeUrl)}" download>Download crew log (resume)</a>` : ""
     }</div>
     <form class="sig" id="sj-sig"><label for="sj-sn">Callsign (your name)</label><input id="sj-sn" name="from_name" required autocomplete="name"><label for="sj-se">Return frequency (email)</label><input id="sj-se" name="from_email" type="email" required autocomplete="email"><label for="sj-sm">Transmission</label><textarea id="sj-sm" name="message" required></textarea><button class="btn" type="submit">Send a signal</button><p class="status" id="sj-sigStatus" aria-live="polite"></p></form>${linksHtml(profile.links)}`,
  };
  TL.chapterCards.forEach(({ key, chapter }) => {
    CARDS[key] = `<p class="kick k-n">${esc(chapter.intro!.kick)}</p><h2>${esc(chapter.intro!.title)}</h2><p class="role">${esc(chapter.intro!.text)}</p>`;
  });
  WORLD.jobs.forEach((j) => {
    CARDS["job-" + j.id] = `${chip("job")}<p class="kick">${esc(j.period)}</p><h2>${esc(j.company)}</h2><p class="role">${esc(j.role)} · ${esc(j.place)}</p><ol>${j.planets
      .map(
        (p, k) =>
          `<li><b><span class="n">Planet ${k + 1} of ${j.planets.length} · </span>${esc(p.t)}</b><p class="d">${esc(p.d)}</p><div class="m"><span class="pk">${KIND[p.kind]}</span>${p.moons
            .map((m) => `<span>${esc(m)}</span>`)
            .join("")}</div></li>`,
      )
      .join("")}</ol><p class="note">Tap any planet to send a shuttle.</p>`;
  });
  WORLD.events.forEach((e) => {
    CARDS["ev-" + e.id] = `${chip(e.category)}<p class="kick" style="color:var(--dim)">${esc(e.tag)}</p><h2>${esc(e.title)}</h2><p class="role">${esc(e.org)}</p><p class="txt">${esc(e.text)}</p>${
      e.kind === "hole" ? `<p class="quote" data-quote>${esc(`"${profile.quote.text}"`)}<small>${esc(profile.quote.by)}</small></p>` : ""
    }`;
  });
  WORLD.projects.forEach((p) => {
    const building = p.status === "in-progress";
    CARDS["proj-" + p.id] = `${chip(building ? "building" : "project")}<p class="kick" style="color:var(--dim)">${building ? "Protostar · still forming" : "Cyan system"}${
      p.when ? " · " + esc(p.when) : ""
    }</p><h2>${esc(p.name)}</h2><p class="role">${esc(p.subtitle)}</p><ul class="pts">${p.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${linksHtml(p.links)}<p class="note">${
      building
        ? "This project is still being built. It becomes a full system when it ships."
        : "Projects are engineered systems: built core, hexagonal orbits, stations. Tap a project system to read it again."
    }</p>`;
  });
  let curCard: string | null = null,
    curP = -2;
  function setCard(key: string | null, pIdx?: number) {
    if (key !== curCard) {
      curCard = key;
      curP = -2;
      if (!key) {
        card.classList.add("hide");
        return;
      }
      card.innerHTML = CARDS[key] ?? "";
      card.classList.remove("hide");
      card.scrollTop = 0;
      applyVisitors();
      const q = card.querySelector("[data-quote]");
      if (q) setTimeout(() => q.classList.add("in"), 900);
    }
    if (pIdx !== undefined && pIdx !== curP) {
      curP = pIdx;
      card.querySelectorAll("li").forEach((li, i) => {
        li.className = i === pIdx ? "on" : i < pIdx ? "done" : "";
      });
      const onEl = card.querySelector<HTMLElement>("li.on");
      if (onEl && card.scrollHeight > card.clientHeight) card.scrollTop = Math.max(0, onEl.offsetTop - card.clientHeight + onEl.offsetHeight + 16);
    }
  }
  let signalAt = -1;
  on(card, "submit", async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const st = card.querySelector<HTMLElement>("#sj-sigStatus")!;
    const fd = new FormData(form);
    const serviceId = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
      templateId = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
      publicKey = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;
    st.textContent = "Transmitting…";
    signalAt = performance.now();
    try {
      if (!serviceId || !templateId || !publicKey) throw new Error("EmailJS is not configured");
      await emailjs.send(
        serviceId,
        templateId,
        { from_name: String(fd.get("from_name") ?? ""), from_email: String(fd.get("from_email") ?? ""), message: String(fd.get("message") ?? "") },
        { publicKey },
      );
      st.textContent = "Signal received. Saurav will reply to your return frequency.";
      form.reset();
    } catch (err) {
      console.error("Signal failed", err);
      st.textContent = "The signal didn't get through. Please try again, or reach out on LinkedIn.";
    }
  });
  on(card, "click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-act=home]")) startWormhole();
  });

  // ================= app state =================
  let lastEra = -1,
    mode: "home" | "auto" | "scroll" | "worm" = "home",
    t = 0,
    playing = false,
    target: number | null = null,
    rate = 1;
  let overrideCard: string | null = null,
    egg: { start: number; was: boolean } | null = null,
    worm: { start: number; from: typeof shipInfo } | null = null,
    lastStCard: string | null = null;
  const intro = $("sj-intro"),
    bar = $("sj-bar"),
    playBtn = $("sj-play"),
    ico = $("sj-ico"),
    modeBtn = $("sj-mode"),
    fill = $("sj-fill"),
    track = $("sj-track"),
    chapName = $("sj-chapName"),
    scrollHint = $("sj-scrollhint"),
    howto = $("sj-howto"),
    pilot = $("sj-pilot"),
    sum = $("sj-sum"),
    sumClose = $("sj-sumClose"),
    homeTop = $("sj-homeTop"),
    legend = $("sj-legend"),
    erasEl = $("sj-eras"),
    hereEl = $("sj-here"),
    cc = $("sj-chapterCard");

  function setPlay(p: boolean) {
    playing = p;
    ico.innerHTML = p
      ? '<rect x="3" y="2" width="4" height="14" fill="currentColor"/><rect x="11" y="2" width="4" height="14" fill="currentColor"/>'
      : '<path d="M4 2l12 7-12 7z" fill="currentColor"/>';
    playBtn.setAttribute("aria-label", p ? "Pause" : "Play");
  }
  function setMode(m: typeof mode) {
    mode = m;
    intro.classList.toggle("off", m !== "home");
    bar.classList.toggle("off", m === "home" || m === "worm");
    playBtn.classList.toggle("off", m !== "auto");
    modeBtn.textContent = m === "auto" ? "Manual" : "Autopilot";
    scrollHint.textContent = m === "scroll" ? (MOB ? "Swipe up for the next stop" : "Scroll or press → for the next stop") : "";
    setPlay(m === "auto");
    if (m === "home") {
      t = 0;
      target = null;
      setCard(null);
    }
    if (m === "home" || m === "worm") {
      howto.classList.remove("on");
      lastEra = -1;
    }
  }
  $("sj-goAuto").onclick = () => {
    homeA0 = (performance.now() / 1000) * 0.32;
    setMode("auto");
  };
  $("sj-goScroll").onclick = () => {
    homeA0 = (performance.now() / 1000) * 0.32;
    setMode("scroll");
    goStop(1);
  };
  playBtn.onclick = () => {
    if (t >= TOTAL - 0.05) t = segs[segs.length - 1].t0;
    setPlay(!playing);
  };
  modeBtn.onclick = () => setMode(mode === "auto" ? "scroll" : "auto");
  on(track, "click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>(".tick");
    if (b) {
      t = ticks[+b.dataset.i!].t + 0.01;
      target = null;
      manual = null;
      overrideCard = null;
      return;
    }
    const r = track.getBoundingClientRect();
    t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * TOTAL;
    target = null;
  });
  on(track, "keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      t = Math.max(0, Math.min(TOTAL - 0.01, t + (e.key === "ArrowRight" ? 5 : -5)));
      target = null;
    }
  });
  function goStop(dir: number) {
    if (mode !== "scroll") return;
    const cur = target ?? t;
    if (dir > 0) target = STOPS.find((s) => s > cur + 0.05) ?? TOTAL - 0.01;
    else {
      let p = 0;
      STOPS.forEach((s) => {
        if (s < cur - 0.3) p = s;
      });
      target = p;
    }
    rate = Math.max(1, Math.abs(target - t) / 3.2);
  }
  let wheelAcc = 0,
    wheelT = 0;
  on(
    window,
    "wheel",
    (e) => {
      if (sum.classList.contains("open") || (e.target as HTMLElement).closest?.("#sj-card")) return;
      if (mode !== "scroll") return;
      wheelAcc += e.deltaY;
      const now = performance.now();
      if (Math.abs(wheelAcc) > 40 && now - wheelT > 650) {
        goStop(Math.sign(wheelAcc));
        wheelAcc = 0;
        wheelT = now;
      }
    },
    { passive: true },
  );
  let ty0: number | null = null;
  on(cv, "touchstart", (e) => (ty0 = e.touches[0].clientY), { passive: true });
  on(
    cv,
    "touchend",
    (e) => {
      if (ty0 == null) return;
      const dy = ty0 - e.changedTouches[0].clientY;
      if (Math.abs(dy) > 40 && mode === "scroll") goStop(Math.sign(dy));
      ty0 = null;
    },
    { passive: true },
  );
  on(window, "keydown", (e) => {
    const el = e.target as HTMLElement;
    if (el.closest?.("input,textarea")) return;
    if (e.key === "Escape") {
      closePilot();
      closeSum();
      legend.classList.remove("open");
    }
    if (sum.classList.contains("open")) return;
    if (mode === "scroll" && ["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) {
      e.preventDefault();
      goStop(1);
    }
    if (mode === "scroll" && ["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) {
      e.preventDefault();
      goStop(-1);
    }
    if (mode === "auto" && e.key === " " && !el.closest?.("button,a")) {
      e.preventDefault();
      playBtn.click();
    }
  });

  // pilot card
  let pilotWas = false;
  function openPilot() {
    if (pilot.classList.contains("open")) return;
    pilotWas = playing;
    setPlay(false);
    pilot.classList.add("open");
    placePilot();
  }
  function closePilot() {
    if (!pilot.classList.contains("open")) return;
    pilot.classList.remove("open");
    if (pilotWas && mode === "auto") setPlay(true);
  }
  function placePilot() {
    const w = pilot.offsetWidth || 320,
      h = pilot.offsetHeight || 260;
    let x = mode === "home" && !MOB ? shipInfo.x - shipInfo.r - 8 - w : shipInfo.x + shipInfo.r + 8;
    let y = shipInfo.y - h / 2;
    if (x + w > W - 12 || (mode === "home" && !MOB && x > W - 460)) x = shipInfo.x - shipInfo.r - 8 - w;
    x = Math.max(12, Math.min(W - w - 12, x));
    y = Math.max(60, Math.min(H - h - 20, y));
    pilot.style.left = x + "px";
    pilot.style.top = y + "px";
  }
  $("sj-pilotX").onclick = closePilot;
  pilot.querySelectorAll<HTMLElement>("[role=tab]").forEach(
    (b) =>
      (b.onclick = () => {
        pilot.querySelectorAll("[role=tab]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
        pilot.querySelectorAll<HTMLElement>("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== b.dataset.tab));
        placePilot();
      }),
  );

  // summary
  let sumWas = false;
  function openSum() {
    sumWas = playing;
    setPlay(false);
    sum.classList.add("open");
    sumClose.hidden = false;
    sumClose.focus();
  }
  function closeSum() {
    if (!sum.classList.contains("open")) return;
    sum.classList.remove("open");
    sumClose.hidden = true;
    if (sumWas && mode === "auto") setPlay(true);
  }
  $("sj-skim").onclick = openSum;
  $("sj-goSum").onclick = openSum;
  sumClose.onclick = closeSum;
  homeTop.onclick = () => startWormhole();
  $("sj-legendBtn").onclick = () => legend.classList.toggle("open");
  $("sj-legendX").onclick = () => legend.classList.remove("open");

  // canvas taps
  on(cv, "click", (e) => {
    if (mode === "worm") return;
    const x = e.clientX,
      y = e.clientY;
    const d = (h: Hit) => Math.hypot(x - h.x, y - h.y) < h.r;
    let hit: Hit | undefined;
    for (const ty of ["pitch", "ship", "planet", "project"]) {
      hit = hits.find((h) => h.type === ty && d(h));
      if (hit) break;
    }
    if (!hit) {
      closePilot();
      overrideCard = null;
      return;
    }
    if (hit.type === "pitch") {
      closePilot();
      startEgg();
    } else if (hit.type === "ship") openPilot();
    else if (hit.type === "planet") {
      manual = { job: hit.job, idx: hit.idx, start: performance.now(), was: playing };
      setPlay(false);
      overrideCard = null;
    } else if (hit.type === "project") {
      overrideCard = "proj-" + hit.p.id;
      if (mode === "auto") {
        pilotWas = playing;
        setPlay(false);
      }
    }
  });
  on(cv, "mousemove", (e) => {
    const h = hits.find((h) => Math.hypot(e.clientX - h.x, e.clientY - h.y) < h.r);
    cv.style.cursor = h ? "pointer" : "default";
  });

  // soccer easter egg: one ring module is a pitch
  function startEgg() {
    egg = { start: performance.now(), was: playing };
    setPlay(false);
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
      if (egg.was && mode === "auto") setPlay(true);
      egg = null;
    }
  }

  // wormhole home: the only wormhole in the journey
  const FLASH: [string, string][] = [];
  [...voyage].reverse().forEach((v) => {
    if (v.type === "job") {
      const j = WORLD.jobs.find((x) => x.id === v.id)!;
      FLASH.push([j.short, STAR[j.star][2]]);
    } else if (v.type === "event") {
      const e = WORLD.events.find((x) => x.id === v.id)!;
      if (e.flash) FLASH.push([e.flash, e.kind === "supernova" ? "255,160,200" : "200,200,255"]);
    }
  });
  FLASH.push(["Milky Way", "255,230,200"]);
  function startWormhole() {
    homeTop.hidden = true;
    root.classList.remove("atEnd");
    worm = { start: performance.now(), from: { ...shipInfo } };
    setMode("worm");
    setCard(null);
    closePilot();
  }
  function drawWorm(now: number, tt: number) {
    if (!worm) return;
    const k = (now - worm.start) / 1000;
    if (k < 2.6) {
      renderWorld(state(TOTAL - 0.01), tt, true);
      const sp = { x: worm.from.x + worm.from.r * 2.6, y: worm.from.y - worm.from.r * 0.4 };
      if (sp.x > W - 40) sp.x = worm.from.x - worm.from.r * 2.6;
      const grow = k < 1.6 ? smooth(k / 1.6) : 1,
        big = k > 1.6 ? Math.pow((k - 1.6) / 1, 2) * Math.max(W, H) * 1.2 : 0,
        r = Math.max(10, worm.from.r * 1.6 * grow) + big;
      glow(sp.x, sp.y, r * 1.5, [
        [0.6, "rgba(200,220,255,.35)"],
        [1, "rgba(200,220,255,0)"],
      ]);
      c.save();
      c.beginPath();
      c.arc(sp.x, sp.y, r, 0, TAU);
      c.clip();
      c.fillStyle = "#050816";
      c.fillRect(sp.x - r, sp.y - r, 2 * r, 2 * r);
      c.translate(sp.x, sp.y);
      c.rotate(tt * 0.4);
      const sc = r / 260;
      c.scale(sc, sc * 0.7);
      c.drawImage(MILKY, -320, -320);
      c.restore();
      c.save();
      c.beginPath();
      c.arc(sp.x, sp.y, r, 0, TAU);
      c.clip();
      for (let i = 1; i < 6; i++) {
        c.strokeStyle = `rgba(255,255,255,${0.12 - i * 0.015})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(sp.x, sp.y, r * (1 - i * 0.14), 0, TAU);
        c.stroke();
      }
      const g = c.createRadialGradient(sp.x, sp.y, r * 0.6, sp.x, sp.y, r);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(220,235,255,.55)");
      c.fillStyle = g;
      c.fillRect(sp.x - r, sp.y - r, 2 * r, 2 * r);
      c.fillStyle = "#3a86d8";
      c.beginPath();
      c.arc(sp.x + r * 0.15, sp.y + r * 0.1, Math.max(3, r * 0.07), 0, TAU);
      c.fill();
      c.restore();
      c.strokeStyle = "rgba(230,240,255,.8)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(sp.x, sp.y, r, 0, TAU);
      c.stroke();
      if (k < 1.6 && r > 30) small(sp.x, sp.y - r - 14, "Wormhole to the Milky Way · Earth", "#e0ecff", 13);
      if (k > 1.6) {
        c.fillStyle = `rgba(5,8,22,${smooth((k - 2.1) / 0.5)})`;
        c.fillRect(0, 0, W, H);
      }
    } else if (k < 5.8) {
      const u = (k - 2.6) / 3.2;
      c.fillStyle = "#02030a";
      c.fillRect(0, 0, W, H);
      const cx = W / 2,
        cy = H / 2,
        M = Math.max(W, H);
      const idx = Math.min(FLASH.length - 1, Math.floor(u * FLASH.length)),
        col = FLASH[idx][1];
      for (let i = 0; i < 26; i++) {
        const p = (i / 26 + u * 3) % 1,
          r = Math.pow(p, 2.4) * M * 0.9;
        c.strokeStyle = `rgba(${col},${0.03 + 0.4 * p * p})`;
        c.lineWidth = 1 + p * 3;
        c.beginPath();
        c.ellipse(cx, cy, r, r * 0.8, 0, 0, TAU);
        c.stroke();
      }
      for (let i = 0; i < 60; i++) {
        const a = i * 2.39996,
          p = (i * 0.137 + u * 4) % 1,
          r0 = Math.pow(p, 2) * M * 0.7;
        c.strokeStyle = `rgba(255,255,255,${p * 0.6})`;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        c.lineTo(cx + Math.cos(a) * r0 * 1.25, cy + Math.sin(a) * r0 * 1.25);
        c.stroke();
      }
      const lu = (u * FLASH.length) % 1;
      c.globalAlpha = Math.sin(lu * Math.PI) * 0.9;
      small(cx, cy, FLASH[idx][0], `rgb(${col})`, MOB ? 22 : 30);
      c.globalAlpha = 1;
      drawHalo(cx, cy + Math.min(W, H) * 0.22, Math.max(20, Math.min(W, H) * 0.05), -Math.PI / 2, tt, 1, false);
    } else {
      drawHome(tt, 0);
      c.fillStyle = `rgba(255,255,255,${1 - smooth((k - 5.8) / 1.2)})`;
      c.fillRect(0, 0, W, H);
      small(W / 2, H * 0.12, "Back in the Milky Way · Earth orbit", "#ffffff", MOB ? 15 : 18);
      if (k > 7) {
        worm = null;
        setMode("home");
      }
    }
  }

  // ================= main render =================
  function renderWorld(st: State, tt: number, noUI: boolean) {
    view.x = st.cam.x;
    view.y = st.cam.y;
    let z = S * st.zoom;
    const cardOn = !!(overrideCard || st.card);
    if (st.seg.type === "dwell") {
      const R = st.seg.job ? st.seg.job.R + 90 : 300,
        availW = W - (W >= 760 && cardOn ? 420 : 0) - 40,
        availH = MOB ? H * 0.52 : H - 160;
      const fz = Math.min(availW / (2 * R), availH / (2 * (R * 0.44 + 150)));
      z = lerp(S, Math.min(fz, S * 1.8), st.fit || 0);
    }
    if (st.hole) z *= 1 + 0.12 * st.hole;
    view.z = z;
    view.ox = W / 2 + (W >= 760 && cardOn ? Math.min(210, W * 0.17) : 0);
    view.oy = MOB ? H * 0.3 : H * 0.47;
    drawBG(tt);
    drawArm();
    WORLD.projects.forEach((p) => drawProject(p, tt));
    WORLD.events.forEach((e) => drawEvent(e, tt));
    WORLD.jobs.forEach((j) => drawJob(j, tt, st));
    drawUncharted(tt);
    // trail
    c.lineCap = "round";
    let prev: [number, number] | null = null;
    for (let k = 0; k <= 30; k++) {
      const s2 = state(t - k * 0.07);
      if (s2.scene !== "world") break;
      const p = toS(s2.ship.x, s2.ship.y);
      if (prev) {
        c.strokeStyle = `rgba(140,200,255,${0.3 * (1 - k / 30)})`;
        c.lineWidth = Math.max(1, 3 * (1 - k / 30));
        c.beginPath();
        c.moveTo(prev[0], prev[1]);
        c.lineTo(p[0], p[1]);
        c.stroke();
      }
      prev = p;
    }
    c.lineCap = "butt";
    const [sx, sy] = toS(st.ship.x, st.ship.y),
      size = Math.max(26, 46 * z);
    if (manual) {
      const tau = (performance.now() - manual.start) / 1000;
      const o = manual.job.pos?.[manual.idx];
      drawHalo(sx, sy, size, st.head, tt, st.thrust, true);
      if (o) {
        if (!trip(shipInfo.dock, { x: o.x, y: o.y, r: Math.max(4, o.p.size * z * 1.25) }, tau)) {
          if (manual.was && mode === "auto") setPlay(true);
          manual = null;
        }
      } else manual = null;
    } else if (st.seg.job && st.pIdx >= 0 && st.tau < 4.4) {
      drawHalo(sx, sy, size, st.head, tt, st.thrust, true);
      const o = st.seg.job.pos?.[st.pIdx];
      if (o) trip(shipInfo.dock, { x: o.x, y: o.y, r: Math.max(4, o.p.size * z * 1.25) }, st.tau);
    } else drawHalo(sx, sy, size, st.head, tt, st.thrust, false);
    if (st.seg.end && signalAt > 0) {
      const k = (performance.now() - signalAt) / 1000;
      if (k < 3)
        for (let i = 0; i < 3; i++) {
          const p = (k * 0.8 + i / 3) % 1;
          c.strokeStyle = `rgba(94,224,255,${0.6 * (1 - p)})`;
          c.lineWidth = 2;
          c.beginPath();
          c.arc(sx, sy, size + p * Math.max(W, H) * 0.5, -0.9, 0.3);
          c.stroke();
        }
    }
    if (!MOB) small(W / 2, 30, "Andromeda galaxy · Earth is far behind in the Milky Way", "rgba(200,190,240,.55)", 12);
    if (noUI) return;
    let key = overrideCard || (manual ? "job-" + manual.job.id : st.card);
    const pi = manual ? manual.idx : st.seg.job ? st.pIdx : undefined;
    if (overrideCard && st.card && st.card !== overrideCard && lastStCard && st.card !== lastStCard) {
      overrideCard = null;
      key = st.card;
    }
    lastStCard = st.card;
    const atEnd = !!st.seg.end;
    homeTop.hidden = !atEnd;
    root.classList.toggle("atEnd", atEnd);
    setCard(key, pi);
    if (st.seg.type === "dwell" && !pilot.classList.contains("open")) {
      c.globalAlpha = 0.5 + 0.45 * Math.sin(tt * 3);
      small(sx, sy + size * 1.25 + 10, "Tap the ship", "#ffc46b", 12);
      c.globalAlpha = 1;
    }
  }

  // ===== life chapters on the timeline =====
  track.insertAdjacentHTML(
    "beforeend",
    ticks.map((ch, i) => `<button class="tick" data-i="${i}" style="left:${(ch.t / TOTAL) * 100}%" aria-label="Jump to ${esc(ch.name)}" title="${esc(ch.name)}"></button>`).join(""),
  );
  erasEl.innerHTML = TL.eras
    .map(
      (e) =>
        `<span style="width:${(((e.t1 - e.t0) / TOTAL) * 100).toFixed(2)}%" title="${esc(e.name)} · ${esc(e.years)}"><b>${esc(e.place || e.name)}</b>${esc(e.years)}</span>`,
    )
    .join("");
  const eraAt = (t: number) => {
    let k = 0;
    TL.eras.forEach((e, i) => {
      if (t >= e.t0 - 0.01) k = i;
    });
    return k;
  };
  const yearAt = (e: (typeof TL.eras)[number], t: number) =>
    e.y0 == null ? e.years : (e.approx ? "~" : "") + Math.floor(lerp(e.y0, e.y1!, Math.max(0, Math.min(1, (t - e.t0) / (e.t1 - e.t0)))));
  let ccTimer = 0;
  function showChapter(i: number) {
    const e = TL.eras[i];
    if (i === 0) return;
    $("sj-ccNum").textContent = "Chapter " + i + " of " + (TL.eras.length - 1);
    $("sj-ccTitle").textContent = e.name + (e.place && e.name !== "Next system" ? " · " + e.place : "");
    $("sj-ccYears").textContent = e.years;
    cc.classList.add("on");
    clearTimeout(ccTimer);
    ccTimer = window.setTimeout(() => cc.classList.remove("on"), 2800);
  }
  function updateTimeline(t: number) {
    const i = eraAt(t),
      e = TL.eras[i];
    if (i !== lastEra) {
      if (lastEra >= 0 && i === lastEra + 1) showChapter(i);
      lastEra = i;
      erasEl.querySelectorAll("span").forEach((s, k) => s.classList.toggle("on", k === i));
    }
    const pct = (t / TOTAL) * 100;
    hereEl.style.left = Math.max(6, Math.min(94, pct)) + "%";
    hereEl.textContent = "You are here · " + yearAt(e, t);
    chapName.textContent = (i ? "Chapter " + i + " · " : "") + e.name + (e.place ? " · " + e.place : "") + " · " + e.years;
    track.setAttribute("aria-valuenow", String(Math.round(pct)));
  }
  function updateHowto(st: State) {
    const onNow = st.scene === "howto";
    howto.classList.toggle("on", onNow);
    if (onNow) howto.querySelectorAll(".st").forEach((el, i) => el.classList.toggle("in", st.u > 0.08 + i * 0.22));
  }

  let last = performance.now(),
    raf = 0;
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const tt = now / 1000;
    hits = [];
    if (mode === "auto" && playing) {
      t += dt;
      if (t >= TOTAL) {
        t = TOTAL - 0.001;
        setPlay(false);
      }
    }
    if (mode === "scroll" && target != null && !manual && !egg) {
      const d = target - t,
        step = dt * rate;
      if (Math.abs(d) <= step) {
        t = target;
        target = null;
      } else t += Math.sign(d) * step;
    }
    if (mode === "worm") drawWorm(now, tt);
    else if (mode === "home") {
      drawHome(tt, 0);
      if (egg) drawEgg(now);
    } else {
      const st = state(t);
      if (st.scene === "leave") {
        drawHome(tt, st.u);
        setCard(st.card);
      } else if (st.scene === "milky") {
        drawMilky(tt, st.u);
        setCard(st.card);
      } else if (st.scene === "arrive") {
        drawArrive(tt, st.u);
        setCard(st.card);
      } else if (st.scene === "howto") {
        drawArrive(tt, 0.999);
        c.fillStyle = "rgba(3,4,10,.55)";
        c.fillRect(0, 0, W, H);
        setCard(null);
      } else {
        renderWorld(st, tt, false);
        if (st.seg === TL.first && st.u < 0.05) {
          c.fillStyle = `rgba(3,4,10,${1 - st.u / 0.05})`;
          c.fillRect(0, 0, W, H);
        }
      }
      if (egg) drawEgg(now);
      fill.style.width = (t / TOTAL) * 100 + "%";
      updateTimeline(t);
      updateHowto(st);
    }
    raf = requestAnimationFrame(frame);
  }
  if (MOB) $("sj-skim").textContent = "Summary";
  setMode("home");
  raf = requestAnimationFrame(frame);

  // test hooks for automated screenshots: add ?journeytest to the URL
  if (location.search.includes("journeytest")) {
    (window as unknown as { __journey: unknown }).__journey = {
      seek: (s: number, m?: "auto" | "scroll") => {
        setMode(m || "auto");
        t = s;
        setPlay(false);
      },
      total: TOTAL,
      ticks,
      eras: TL.eras.map((e) => ({ name: e.name, t0: e.t0 })),
      pilot: openPilot,
      egg: startEgg,
      worm: startWormhole,
    };
  }

  return {
    destroy() {
      cancelAnimationFrame(raf);
      clearTimeout(ccTimer);
      ac.abort();
    },
    setVisitors(n) {
      visitors = n;
      applyVisitors();
    },
  };
}
