// Lays the map out from the content file and builds the one timeline that
// autopilot plays and Manual mode steps through.
import {
  events,
  jobs,
  projects,
  voyage,
  type Achievement,
  type Chapter,
  type CosmicEvent,
  type Job,
  type Project,
  type PlanetKind,
} from "@/content/journey";

export interface Pt {
  x: number;
  y: number;
}

export interface Planet {
  t: string;
  d: string;
  kind: PlanetKind;
  moons: string[];
  r: number;
  size: number;
  ph: number;
  sp: number;
}

export interface PlanetPos {
  p: Planet;
  i: number;
  x: number;
  y: number;
  back: boolean;
}

export interface WJob extends Omit<Job, "achievements"> {
  x: number;
  y: number;
  sr: number;
  R: number;
  planets: Planet[];
  pos?: PlanetPos[];
}

export interface WProject extends Project {
  x: number;
  y: number;
}

export interface WEvent extends CosmicEvent {
  x: number;
  y: number;
}

export interface Win {
  a: number;
  b: number;
  card: string;
  pos?: Pt & { hole?: boolean };
  c?: number;
}

export interface Seg {
  type: "scene" | "travel" | "dwell";
  t0: number;
  t1: number;
  dur: number;
  card: string | null;
  scene?: "leave" | "milky" | "arrive" | "howto";
  pts?: Pt[];
  wins?: Win[];
  F?: number[];
  job?: WJob;
  at?: Pt;
  center?: Pt;
  pt?: number;
  intro?: number;
  end?: boolean;
  head?: number;
}

export interface Tick {
  name: string;
  t: number;
}

export interface Era {
  name: string;
  place?: string;
  years: string;
  t0: number;
  t1: number;
  y0?: number;
  y1?: number;
  approx?: boolean;
}

export interface Timeline {
  segs: Seg[];
  T: number;
  ticks: Tick[];
  stops: number[];
  eras: Era[];
  first: Seg;
  chapterCards: { key: string; chapter: Chapter }[];
}

const sunR = (n: number) => 8 + 3.6 * n; // a sun grows with its number of planets

function toPlanets(list: Achievement[], ji: number, sr: number): Planet[] {
  return list.map((a, i) => ({
    t: a.title,
    d: a.detail,
    kind: a.planet,
    moons: a.tools ?? [],
    r: sr * 2.4 + 46 + i * 50,
    size: 11 + ((i * 5 + ji * 3) % 3) * 3,
    ph: (i * 2.1 + ji) % 6.28,
    sp: 0.16 / Math.sqrt(1 + i),
  }));
}

// ------------------------------------------------------------------ layout
export const ARR: Pt = { x: -200, y: 0 };
const FIRST_GAP = 1300; // from a system to the first stop after it
const STOP_GAP = 700; // between stops
const LAST_GAP = 1050; // from the last stop to the next system
const JOB_GAP = 1350; // system to system with nothing between

const byId = <T extends { id: string }>(list: T[], id: string, what: string): T => {
  const hit = list.find((x) => x.id === id);
  if (!hit) throw new Error(`journey content: no ${what} with id "${id}"`);
  return hit;
};

export interface World {
  jobs: WJob[];
  projects: WProject[];
  events: WEvent[];
  unch: Pt;
  length: number;
}

type LegItem = { kind: "event"; e: WEvent } | { kind: "project"; p: WProject };

function stopY(item: LegItem, i: number): number {
  const up = i % 2 === 0;
  if (item.kind === "project") return up ? -600 : 600;
  if (item.e.kind === "hole") return 120;
  return up ? -330 : 240;
}

export function buildWorld(): World {
  const wJobs: WJob[] = [];
  const wProjects: WProject[] = [];
  const wEvents: WEvent[] = [];
  let x = ARR.x;
  let pending: LegItem[] = [];
  const place = (nextGap: number) => {
    pending.forEach((it, i) => {
      x += i === 0 ? FIRST_GAP : STOP_GAP;
      const y = stopY(it, i);
      if (it.kind === "event") Object.assign(it.e, { x, y });
      else Object.assign(it.p, { x, y });
    });
    x += pending.length ? nextGap : JOB_GAP;
    pending = [];
  };
  for (const s of voyage) {
    if (s.type === "event") {
      const e: WEvent = { ...byId(events, s.id, "event"), x: 0, y: 0 };
      wEvents.push(e);
      pending.push({ kind: "event", e });
    } else if (s.type === "project") {
      const p: WProject = { ...byId(projects, s.id, "project"), x: 0, y: 0 };
      wProjects.push(p);
      pending.push({ kind: "project", p });
    } else if (s.type === "job") {
      const j = byId(jobs, s.id, "job");
      place(LAST_GAP);
      const ji = wJobs.length;
      const sr = sunR(j.achievements.length);
      const planets = toPlanets(j.achievements, ji, sr);
      wJobs.push({ ...j, x, y: ji % 2 === 0 ? -120 : 150, sr, planets, R: planets[planets.length - 1]?.r ?? sr * 3 });
    }
  }
  place(950);
  return { jobs: wJobs, projects: wProjects, events: wEvents, unch: { x, y: -40 }, length: x };
}

// ------------------------------------------------------------------ easing / paths
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
export const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

function cr(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const t2 = t * t,
    t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}
export function pathAt(pts: Pt[], u: number): Pt {
  const n = pts.length - 1,
    s = Math.min(Math.max(u, 0) * n, n - 1e-6),
    i = Math.floor(s),
    t = s - i;
  return cr(pts[Math.max(i - 1, 0)], pts[i], pts[i + 1], pts[Math.min(i + 2, n)], t);
}
/** travel progress (0..1 of path) -> time fraction */
export const uForE = (s: Seg, e: number) => {
  const F = s.F!,
    N = F.length - 1,
    x = Math.max(0, Math.min(1, e)) * N,
    i = Math.min(N - 1, Math.floor(x));
  return F[i] + (F[i + 1] - F[i]) * (x - i);
};
/** time fraction -> travel progress */
export const eAt = (s: Seg, u: number) => {
  const F = s.F!,
    N = F.length - 1;
  u = Math.max(0, Math.min(1, u));
  let lo = 0,
    hi = N;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (F[m] <= u) lo = m;
    else hi = m;
  }
  return (lo + (u - F[lo]) / (F[hi] - F[lo] || 1)) / N;
};

// ------------------------------------------------------------------ timeline
const PACE = 1.35; // slower cruise so visitors can read the cards
const PLANET_SECONDS = 6;
const SYSTEM_INTRO = 3.5;

export const park = (j: WJob): Pt => ({ x: j.x - 40, y: j.y + j.R * 0.44 + 110 });
const isProject = (x: WEvent | WProject): x is WProject => "points" in x;

export function buildTimeline(world: World): Timeline {
  const segs: Seg[] = [];
  let tt = 0;
  const ticks: Tick[] = [];
  const add = (s: Omit<Seg, "t0" | "t1">): Seg => {
    const seg = { ...s, t0: tt, t1: tt + s.dur } as Seg;
    tt = seg.t1;
    segs.push(seg);
    return seg;
  };

  function travel(from: Pt, to: Pt, stops: (WEvent | WProject)[], extra: Win[]): Seg {
    const k = stops.length;
    const dur = +((6 + 6 * k) * PACE).toFixed(1);
    const pts: Pt[] = [from];
    const wins: Win[] = [];
    const slows: number[] = [];
    stops.forEach((e) => {
      const off = !isProject(e) && e.kind === "hole" ? 240 : isProject(e) ? 300 : 180;
      pts.push({ x: e.x, y: e.y + (e.y < 0 ? off : -off) });
    });
    pts.push(to);
    stops.forEach((e, i) => {
      const c = (i + 1) / (k + 1),
        hw = 0.42 / (k + 1);
      const hole = !isProject(e) && e.kind === "hole";
      wins.push({ a: c - hw, b: c + hw, card: (isProject(e) ? "proj-" : "ev-") + e.id, pos: { x: e.x, y: e.y, hole }, c });
      if (hole) slows.push(c);
    });
    extra.forEach((w) => wins.push(w));
    const N = 240,
      F = [0];
    for (let i = 1; i <= N; i++) {
      const e = (i - 0.5) / N;
      let w = 1 / (Math.pow(Math.sin(Math.PI * e), 0.75) + 0.07);
      slows.forEach((c) => {
        w *= 1 + 3.2 * Math.exp(-(((e - c) / 0.06) ** 2));
      });
      F.push(F[i - 1] + w);
    }
    const tot = F[N];
    for (let i = 0; i <= N; i++) F[i] /= tot;
    return add({ type: "travel", pts, wins, F, dur, card: null });
  }

  add({ type: "scene", scene: "leave", dur: 4.5, card: "leave" });
  add({ type: "scene", scene: "milky", dur: 5, card: "milky" });
  add({ type: "scene", scene: "arrive", dur: 3.6, card: "arrive" });
  add({ type: "scene", scene: "howto", dur: 8, card: null });
  ticks.push({ name: "Launch", t: 0 });

  const endAt: Pt = { x: world.unch.x - 120, y: world.unch.y + 250 };
  const eras: Era[] = [{ name: "Leaving Earth", years: "Today", t0: 0, t1: 0 }];
  const chapterCards: { key: string; chapter: Chapter }[] = [];
  let first: Seg | null = null;

  // walk the voyage in legs: stops between two systems become one travel segment
  let from: Pt = ARR;
  let legStops: (WEvent | WProject)[] = [];
  let legChapters: { chapter: Chapter; at: number }[] = [];
  let jobIdx = 0,
    evIdx = 0,
    pjIdx = 0;
  let pendingJobChapter: Chapter | null = null;

  const flushLeg = (to: Pt) => {
    const extra: Win[] = [];
    legChapters.forEach(({ chapter, at }) => {
      if (chapter.intro && at === 0) {
        const key = "chap-" + chapterCards.length;
        chapterCards.push({ key, chapter });
        extra.push({ a: 0, b: first ? 0.1 : 0.08, card: key });
      }
    });
    const seg = travel(from, to, legStops, extra);
    if (!first) first = seg;
    legChapters.forEach(({ chapter, at }) => {
      const t0 = at === 0 ? seg.t0 : seg.t0 + uForE(seg, seg.wins![at].a) * seg.dur;
      pushEra(chapter, t0);
    });
    legStops = [];
    legChapters = [];
  };
  const pushEra = (c: Chapter, t0: number) => {
    eras.push({ name: c.name, place: c.place, years: c.years, t0, t1: 0, y0: c.fromYear, y1: c.toYear, approx: c.approx });
    if (c.tick) ticks.push({ name: c.tick, t: t0 });
  };

  let lastChapter: Chapter | null = null;
  for (const s of voyage) {
    if (s.type === "chapter") {
      lastChapter = s.chapter;
      continue;
    }
    if (s.type === "event" || s.type === "project") {
      const item = s.type === "event" ? world.events[evIdx++] : world.projects[pjIdx++];
      if (lastChapter) {
        legChapters.push({ chapter: lastChapter, at: legStops.length });
        lastChapter = null;
      }
      legStops.push(item);
      continue;
    }
    const j = world.jobs[jobIdx++];
    if (lastChapter) {
      pendingJobChapter = lastChapter;
      lastChapter = null;
    }
    flushLeg(park(j));
    if (pendingJobChapter) {
      pushEra(pendingJobChapter, tt);
      pendingJobChapter = null;
    }
    ticks.push({ name: j.short, t: tt });
    add({
      type: "dwell",
      job: j,
      at: park(j),
      center: { x: j.x, y: j.y },
      dur: SYSTEM_INTRO + j.planets.length * PLANET_SECONDS,
      card: "job-" + j.id,
      pt: PLANET_SECONDS,
      intro: SYSTEM_INTRO,
    });
    from = park(j);
  }
  if (lastChapter) legChapters.push({ chapter: lastChapter, at: legStops.length });
  flushLeg(endAt);

  ticks.push({ name: "Next", t: tt });
  eras.push({ name: "Next system", place: "Yet to be explored", years: "Now", t0: tt, t1: 0 });
  add({ type: "dwell", end: true, at: endAt, center: { x: world.unch.x, y: world.unch.y + 40 }, dur: 6, card: "end" });

  segs.forEach((s, i) => {
    if (s.type === "dwell") {
      const p = segs[i - 1].pts;
      if (p) {
        const a = p[p.length - 2],
          b = p[p.length - 1];
        s.head = Math.atan2(b.y - a.y, b.x - a.x);
      }
    }
  });

  const stops = [0];
  segs.forEach((s) => {
    if (s.scene === "milky") stops.push(s.t0 + 3.2);
    if (s.scene === "howto") stops.push(s.t0 + 7.5);
    if (s.type === "travel") s.wins!.forEach((w) => w.pos && w.c !== undefined && stops.push(s.t0 + uForE(s, w.c) * s.dur));
    if (s.type === "dwell") {
      if (s.job) s.job.planets.forEach((_, i) => stops.push(s.t0 + s.intro! + i * s.pt! + s.pt! * 0.65));
      else stops.push(s.t0 + 2.5);
    }
  });
  stops.sort((a, b) => a - b);
  eras.sort((a, b) => a.t0 - b.t0);
  eras.forEach((e, i) => (e.t1 = i < eras.length - 1 ? eras[i + 1].t0 : tt));
  ticks.sort((a, b) => a.t - b.t);

  return { segs, T: tt, ticks, stops, eras, first: first ?? segs[4], chapterCards };
}
