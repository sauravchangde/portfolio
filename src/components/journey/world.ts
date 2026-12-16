// Shared types and small math for the space scene. Skim and Explore build their
// own layouts in engine.ts; nothing here needs coordinates from the content file.
import type { Achievement, CosmicEvent, Job, PlanetKind, Project } from "@/content/journey";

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

/** A job drawn as a solar system: the sun grows with its number of planets. */
export interface WJob extends Omit<Job, "achievements" | "skim"> {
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

const sunR = (n: number) => 8 + 3.6 * n;

/** Turns a job and a list of its achievements into a drawable system at (x, y). */
export function makeSystem(job: Job, list: Achievement[], ji: number, x: number, y: number): WJob {
  const sr = sunR(list.length);
  const planets = list.map((a, i) => ({
    t: a.title,
    d: a.detail,
    kind: a.planet,
    moons: a.tools ?? [],
    r: sr * 2.4 + 46 + i * 50,
    size: 11 + ((i * 5 + ji * 3) % 3) * 3,
    ph: (i * 2.1 + ji) % 6.28,
    sp: 0.16 / Math.sqrt(1 + i),
  }));
  const { achievements: _a, skim: _s, ...rest } = job;
  void _a;
  void _s;
  return { ...rest, x, y, sr, R: planets[planets.length - 1].r, planets };
}

export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
export const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
