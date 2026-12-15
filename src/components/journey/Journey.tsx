"use client";

import { useEffect, useRef } from "react";
import { events, jobs, profile, projects } from "@/content/journey";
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

  const edu = events.filter((e) => e.category === "edu");
  const activities = events.filter((e) => e.category === "extra");
  const spiritual = events.filter((e) => e.category === "spirit");

  return (
    <div ref={rootRef} className={`sj ${className}`}>
      <canvas id="sj-canvas" aria-label="Animated map of Saurav's career as a voyage through a galaxy" role="img" />

      <div id="sj-top">
        <div className="brand">
          {profile.firstName} {profile.lastName} <span>· career flight log</span>
        </div>
        <div className="topActs">
          <button className="btn" id="sj-homeTop" hidden>
            Return to Earth
          </button>
          <button className="ghost" id="sj-legendBtn">
            Legend
          </button>
          <button className="ghost" id="sj-skim">
            Skip to summary
          </button>
        </div>
      </div>

      <div id="sj-intro" className="panel">
        <h1>
          <b>{profile.firstName}</b> {profile.lastName}
        </h1>
        <p className="line">{profile.tagline}</p>
        <p className="hint">Tap the ship to meet the pilot.</p>
        <div className="acts">
          <button className="btn" id="sj-goAuto">
            Start the journey
          </button>
          <button className="btn alt" id="sj-goScroll">
            Scroll at your own pace
          </button>
          <button className="btn alt" id="sj-goSum">
            Skip to summary
          </button>
        </div>
      </div>

      <div id="sj-card" className="panel hide" aria-live="polite" />
      <div id="sj-chapterCard" aria-hidden="true">
        <small id="sj-ccNum" />
        <h2 id="sj-ccTitle" />
        <p id="sj-ccYears" />
      </div>

      <div id="sj-legend" className="panel" role="dialog" aria-label="Legend">
        <button className="x" id="sj-legendX" aria-label="Close">
          ×
        </button>
        <p className="kick" style={{ color: "var(--ink)" }}>
          How to read this galaxy
        </p>
        <div>
          <i style={{ background: "#ffc46b", boxShadow: "0 0 10px #ffc46b" }} />
          <p>
            Professional · Job<small>Warm star. Each planet is something I did there.</small>
          </p>
        </div>
        <div>
          <i style={{ background: "#5ee0ff" }} />
          <p>
            Project<small>Cyan, engineered system with stations. A protostar is a project still being built.</small>
          </p>
        </div>
        <div>
          <i style={{ background: "#9be3b0" }} />
          <p>
            Education<small>Quasar and supernova: graduations.</small>
          </p>
        </div>
        <div>
          <i style={{ background: "#ff9fb8" }} />
          <p>
            Extracurricular<small>Comets, nebulae, pulsars and more.</small>
          </p>
        </div>
        <div>
          <i style={{ background: "#b79cff" }} />
          <p>
            Spiritual<small>Black hole, where the ship slows down.</small>
          </p>
        </div>
        <p className="note">The bar at the bottom shows the year and life chapter.</p>
      </div>

      <div id="sj-howto">
        <div className="box panel">
          <p className="kick k-n">Before we start</p>
          <h2>How to read this galaxy</h2>
          <div className="st">
            <div className="ic">
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="9" fill="#ffd66b" />
                <circle cx="22" cy="22" r="16" fill="none" stroke="#ffd89a" strokeOpacity=".5" />
                <circle cx="38" cy="22" r="3.5" fill="#7fb2ff" />
              </svg>
            </div>
            <div>
              <b>Warm stars are jobs</b>
              <span>Each planet is something I did there. Moons are the tools.</span>
            </div>
          </div>
          <div className="st">
            <div className="ic">
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                <polygon points="22,8 34,15 34,29 22,36 10,29 10,15" fill="none" stroke="#5ee0ff" strokeWidth="2" />
                <circle cx="22" cy="22" r="5" fill="#bff4ff" />
              </svg>
            </div>
            <div>
              <b>Cyan systems are projects</b>
              <span>Built things, from class to side projects.</span>
            </div>
          </div>
          <div className="st">
            <div className="ic">
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                <line x1="8" y1="36" x2="30" y2="14" stroke="#ff9fb8" strokeWidth="3" strokeLinecap="round" opacity=".6" />
                <circle cx="32" cy="12" r="5" fill="#fff" />
              </svg>
            </div>
            <div>
              <b>Cosmic events are life outside work</b>
              <span>Pink: extracurriculars. Green: graduations. Violet: spiritual.</span>
            </div>
          </div>
          <p className="note">Everything is in time order. The bar at the bottom shows the year.</p>
        </div>
      </div>

      <div id="sj-bar" className="off">
        <div className="row">
          <button id="sj-play" aria-label="Pause">
            <svg id="sj-ico" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" />
          </button>
          <div id="sj-track" role="slider" aria-label="Journey progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} tabIndex={0}>
            <div className="rail" />
            <div id="sj-fill" />
            <div id="sj-here">You are here</div>
          </div>
          <button className="ghost" id="sj-mode">
            Manual
          </button>
        </div>
        <div id="sj-eras" />
        <div className="chap">
          <span id="sj-chapName" />
          <span id="sj-scrollhint" />
        </div>
      </div>

      <div id="sj-pilot" className="panel" role="dialog" aria-label="Pilot">
        <button className="x" id="sj-pilotX" aria-label="Close">
          ×
        </button>
        <p className="kick">Pilot on board</p>
        <h2>
          {profile.firstName} {profile.lastName}
        </h2>
        <p className="role">
          {profile.title} · {profile.location}
        </p>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected="true" data-tab="links">
            Pilot
          </button>
          <button role="tab" aria-selected="false" data-tab="crew">
            Crew quarters
          </button>
        </div>
        <div data-pane="links">
          <div className="links">
            {profile.links.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                {l.label}
              </a>
            ))}
            {profile.resumeUrl ? (
              <a href={profile.resumeUrl} download>
                Resume
              </a>
            ) : null}
          </div>
          <p className="visitors" data-visitors hidden />
        </div>
        <div data-pane="crew" className="crew" hidden>
          <dl>
            <dt>Soccer</dt>
            <dd>{profile.crew.soccer}</dd>
            <dt>Films</dt>
            <dd>{profile.crew.films}</dd>
            <dt>Books</dt>
            <dd>{profile.crew.books}</dd>
          </dl>
          <blockquote>
            &ldquo;{profile.quote.text}&rdquo;<small>{profile.quote.by}</small>
          </blockquote>
          <p className="egg">One ring module is a football pitch. Tap the green module.</p>
        </div>
      </div>

      {/* The plain-text summary. Also what search engines read. */}
      <div id="sj-sum" role="dialog" aria-label="Summary">
        <div className="in">
          <h2>Summary</h2>
          <p>The whole journey as a plain list.</p>
          <h3>Work</h3>
          {[...jobs].reverse().map((j) => (
            <section key={j.id}>
              <h4>
                {j.company} · {j.role}
              </h4>
              <p>
                {j.place} · {j.period}
              </p>
              <ul>
                {j.achievements.map((a) => (
                  <li key={a.title}>
                    <b>{a.title}.</b> {a.detail}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <h3>Projects</h3>
          {projects.map((p) => (
            <section key={p.id}>
              <h4>
                {p.name}
                {p.status === "in-progress" ? " (in progress)" : ""}
              </h4>
              <p>{p.subtitle}</p>
              <ul>
                {p.points.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              {p.links?.length ? (
                <div className="links">
                  {p.links.map((l) => (
                    <a key={l.href} href={l.href} {...(/^https?:/.test(l.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                      {l.label}
                    </a>
                  ))}
                </div>
              ) : null}
            </section>
          ))}
          <h3>Education</h3>
          {edu.map((e) => (
            <section key={e.id}>
              <h4>{e.title}</h4>
              <p>{e.org}</p>
            </section>
          ))}
          <h3>Activities</h3>
          {activities.map((e) => (
            <section key={e.id}>
              <h4>{e.title}</h4>
              <p>{e.org}</p>
              <ul>
                <li>{e.text}</li>
              </ul>
            </section>
          ))}
          <h3>Spiritual</h3>
          {spiritual.map((e) => (
            <section key={e.id}>
              <h4>{e.title}</h4>
              <p>{e.org}</p>
              <ul>
                <li>{e.text}</li>
              </ul>
            </section>
          ))}
          <h3>Crew quarters</h3>
          <section>
            <ul>
              <li>Soccer: {profile.crew.soccer}</li>
              <li>Films: {profile.crew.films.replace(/ \(.*?\)/g, "")}</li>
              <li>Books: {profile.crew.books}</li>
              <li>
                &ldquo;{profile.quote.text}&rdquo; {profile.quote.by}
              </li>
            </ul>
          </section>
          <h3>Contact</h3>
          <section>
            <div className="links">
              {profile.links.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                  {l.label}
                </a>
              ))}
              {profile.resumeUrl ? (
                <a href={profile.resumeUrl} download>
                  Resume
                </a>
              ) : null}
            </div>
            <p className="visitors" data-visitors hidden />
          </section>
        </div>
      </div>
      <button className="ghost" id="sj-sumClose" hidden>
        Back to the journey
      </button>
    </div>
  );
}
