"use client";

import { useEffect, useRef } from "react";
import { jobs, profile } from "@/content/journey";
import { mountJourney } from "./engine";
import "./journey.css";

const VISITOR_KEY = "sj-explorer-id";

/** Counts this browser once (anonymous ID kept on the device), then returns the total. */
async function loadVisitors(): Promise<number | null> {
  let returning = false;
  try {
    returning = !!localStorage.getItem(VISITOR_KEY);
    if (!returning) localStorage.setItem(VISITOR_KEY, crypto.randomUUID());
  } catch {
    // storage blocked: the server cookie still prevents double counting
  }
  try {
    const res = await fetch("/api/visitors", { method: "POST", headers: { "x-explorer": returning ? "returning" : "new" } });
    if (!res.ok) return null;
    const data = (await res.json()) as { count: number | null };
    return typeof data.count === "number" ? data.count : null;
  } catch {
    return null;
  }
}

export default function Journey({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    document.body.classList.add("sj-lock");
    const api = mountJourney(root);
    let alive = true;
    loadVisitors().then((n) => alive && api.setVisitors(n));
    return () => {
      alive = false;
      api.destroy();
      document.body.classList.remove("sj-lock");
    };
  }, []);

  return (
    <div ref={rootRef} className={`sj ${className}`}>
      <canvas id="sj-canvas" aria-label="Saurav's ring-shaped spaceship flying past his career, drawn as solar systems" role="img" />

      <div id="sj-home">
        <h1>
          {profile.firstName} {profile.lastName}
        </h1>
        <p className="lead">{profile.tagline}</p>
        <div className="row">
          <button className="btn gold" id="sj-goSkim" type="button">
            Skim<small>1 minute · jobs</small>
          </button>
          <button className="btn line" id="sj-goExplore" type="button">
            Explore<small>fly it yourself</small>
          </button>
        </div>
        <p className="tap">Tap the ship for GitHub, LinkedIn and LeetCode</p>
        <p className="visitors" data-visitors hidden />
      </div>

      <div id="sj-top" className="hide">
        <button className="pill" id="sj-homeBtn" type="button" aria-label="Back to start">
          ✕
        </button>
        <div id="sj-skimProg" className="hide" aria-hidden="true">
          {jobs.map((j) => (
            <span key={j.id}>
              <b />
            </span>
          ))}
        </div>
        <div id="sj-found" className="hide" aria-live="polite" />
        <button className="pill hide" id="sj-pause" type="button">
          Pause
        </button>
      </div>

      <canvas id="sj-radar" className="hide" width={192} height={192} aria-hidden="true" />
      <div id="sj-stick" className="hide" role="application" aria-label="Joystick. On a keyboard, use the arrow keys or W A S D.">
        <div id="sj-knob" />
      </div>
      <div id="sj-hint" className="hide">
        Drag the stick to fly. Get close to anything that glows.
        <br />
        <span className="dim">Tip: tap the green module on the ship.</span>
      </div>
      <button className="btn gold hide" id="sj-near" type="button" />

      <div id="sj-sheet" role="dialog" aria-live="polite">
        <div id="sj-sheetIn" />
      </div>
    </div>
  );
}
