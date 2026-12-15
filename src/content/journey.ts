/**
 * Everything the space journey shows lives in this one file.
 *
 * The `voyage` list at the bottom is the route, in time order. The ship flies it
 * from top to bottom, and the map lays itself out from it, so there are no
 * coordinates to maintain.
 *
 * To add a project: add an entry to `projects`, then put `project('its-id')`
 * where it belongs in `voyage` (usually under "Recent projects").
 * Set `status: "in-progress"` to show it as a protostar until it is built.
 */

export type PlanetKind = "rocky" | "gas" | "ice" | "lava" | "ocean" | "desert";
export type StarType = "orange" | "yellow" | "white" | "blue";
export type EventKind =
  | "binary"
  | "aurora"
  | "nebula"
  | "comet"
  | "meteor"
  | "pulsar"
  | "station"
  | "eclipse"
  | "hole"
  | "quasar"
  | "supernova";
export type EventCategory = "extra" | "edu" | "spirit";

/** One planet: something done at a job. Moons are the tools used. */
export interface Achievement {
  title: string;
  detail: string;
  planet: PlanetKind;
  tools?: string[];
}

/** A job is a warm solar system. The sun grows with its number of planets. */
export interface Job {
  id: string;
  /** Short name for the timeline tick */
  short: string;
  company: string;
  role: string;
  place: string;
  period: string;
  star: StarType;
  achievements: Achievement[];
}

export interface Link {
  label: string;
  href: string;
}

/** A project is a cyan, engineered system (or a protostar while in progress). */
export interface Project {
  id: string;
  name: string;
  subtitle: string;
  when?: string;
  status?: "built" | "in-progress";
  points: string[];
  links?: Link[];
}

/** Life outside work: extracurriculars, graduations, spiritual programs. */
export interface CosmicEvent {
  id: string;
  kind: EventKind;
  category: EventCategory;
  /** Small line under the drawing on the map */
  mapLabel: string;
  /** Line above the title on the card */
  tag: string;
  title: string;
  org: string;
  text: string;
  /** Name flashed in the wormhole on the way home (graduations) */
  flash?: string;
}

/** Start of a life chapter on the timeline bar. */
export interface Chapter {
  name: string;
  place: string;
  years: string;
  /** Used for the "You are here · year" label */
  fromYear: number;
  toYear: number;
  approx?: boolean;
  /** Short name for the timeline tick, when the chapter does not start at a job */
  tick?: string;
  /** Optional card shown as the ship sets off into this chapter */
  intro?: { kick: string; title: string; text: string };
}

export type VoyageStop =
  | { type: "chapter"; chapter: Chapter }
  | { type: "job"; id: string }
  | { type: "project"; id: string }
  | { type: "event"; id: string };

// ---------------------------------------------------------------- profile

export const profile = {
  firstName: "Saurav",
  lastName: "Changde",
  title: "Software Developer",
  location: "Aurora, CO",
  tagline: "Software developer. My career, charted as a voyage through another galaxy.",
  openTo: "Open to software and data roles.",
  links: [
    { label: "GitHub", href: "https://github.com/sauravchangde" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/saurav-avinash-changde-37985a139/" },
    { label: "LeetCode", href: "https://leetcode.com/u/SauravChangde/" },
  ] as Link[],
  /** Put the PDF in /public and set e.g. "/Saurav_Changde_Resume.pdf" to show the download button. */
  resumeUrl: "" as string,
  crew: {
    soccer: "Liverpool FC",
    films: "Interstellar (this ship's inspiration), Star Wars",
    books: "Harry Potter",
  },
  quote: {
    text: "Peace is happiness at rest, and happiness is peace in motion.",
    by: "Naval Ravikant",
  },
};

// ---------------------------------------------------------------- jobs

export const jobs: Job[] = [
  {
    id: "trainee",
    short: "LTIMindtree '20",
    company: "LTIMindtree",
    role: "Graduate Engineer Trainee",
    place: "Mumbai, India",
    period: "Nov 2020 – Jun 2021",
    star: "orange",
    achievements: [
      {
        title: "Online Exam Platform Prototype",
        detail: "Built CodeBookTests in Java, Spring Boot, Angular and MySQL.",
        planet: "ocean",
        tools: ["Java", "Spring Boot", "Angular", "MySQL"],
      },
    ],
  },
  {
    id: "ltim",
    short: "LTIMindtree '21–23",
    company: "LTIMindtree",
    role: "Cloud Services and Software Engineer",
    place: "Pune, India",
    period: "Jul 2021 – Jun 2023",
    star: "yellow",
    achievements: [
      {
        title: "Database Job Reliability",
        detail: "50+ SQL Server jobs were failing, so I fixed their scripts; they ran 99.9% of the time.",
        planet: "rocky",
        tools: ["SQL Server"],
      },
      {
        title: "Infrastructure Cost Savings",
        detail: "Tracked unused servers and shut down 20+, saving about $480K over two years.",
        planet: "ice",
      },
      {
        title: "Release Visibility Dashboard",
        detail: "Teams tracked releases by email, so I built a dashboard showing each release’s stage.",
        planet: "gas",
      },
      {
        title: "Deployment Automation",
        detail: "Automated manual releases with Jenkins, Docker and Python; deploys got 20% faster.",
        planet: "lava",
        tools: ["Jenkins", "Docker", "Python"],
      },
      {
        title: "Application Performance Tuning",
        detail: "A Nordic bank’s app was slow, so I removed unnecessary code; it ran 10% faster.",
        planet: "desert",
      },
    ],
  },
  {
    id: "mymech",
    short: "MyMech",
    company: "MyMech LLC",
    role: "Backend Developer Intern",
    place: "Denver, CO",
    period: "Oct 2025 – Jul 2026",
    star: "white",
    achievements: [
      {
        title: "AI Cost Reduction (RAG)",
        detail: "The AI read costly extra text, so I built a Python step that feeds it only that car’s documents.",
        planet: "gas",
        tools: ["Python", "RAG"],
      },
      {
        title: "Parts Inventory System",
        detail: "Garages couldn’t track spare parts, so I built an inventory where mechanics track stock.",
        planet: "rocky",
      },
    ],
  },
  {
    id: "arterial",
    short: "Arterial",
    company: "Arterial",
    role: "Software Developer",
    place: "Denver, CO",
    period: "Sep 2026 – Oct 2026",
    star: "blue",
    achievements: [
      {
        title: "Data Ingestion Optimization",
        detail:
          "Trucks re-uploaded the same road issues to AWS S3, so I built a per-area limit. In a Boulder simulation, stored data fell 94% while 93% of signs were still found.",
        planet: "ice",
        tools: ["AWS S3"],
      },
      {
        title: "Repair Prioritization Model",
        detail: "Crews didn’t know what to fix first, so I designed a score that ranks potholes.",
        planet: "rocky",
      },
      {
        title: "ML Data Quality Pipeline",
        detail: "The model flagged false potholes, so I set up Docker-based labeling; retrains got cleaner.",
        planet: "gas",
        tools: ["Docker"],
      },
      {
        title: "Multi-Tenant Access Control",
        detail: "Set database rules so each city or vendor sees only its own work orders.",
        planet: "desert",
      },
      {
        title: "City Stakeholder Partnership",
        detail: "Met with the City of Boulder weekly and helped build the dashboard their teams use.",
        planet: "ocean",
      },
    ],
  },
];

// ---------------------------------------------------------------- projects

export const projects: Project[] = [
  {
    id: "ucdctf",
    name: "UCDCTF Challenge",
    subtitle: "Cybersecurity CTF game · CU Denver",
    when: "2024",
    points: [
      "Built with Sunil Vechalapu at CU Denver, under the guidance of Prof. Haadi Jafarian: a browser-based capture-the-flag game where solving each level unlocks the next.",
      "Levels include cryptography puzzles, a cipher hidden in an image and an audio file, SQL injection, and finding an encrypted flag in a network capture with Wireshark.",
    ],
    links: [
      { label: "Play it", href: "https://ucdctf-challenge.vercel.app/" },
      { label: "Code", href: "https://github.com/sauravchangde/UCDCTF_Challenge" },
    ],
  },
  {
    id: "vocal",
    name: "VocalScribe",
    subtitle: "Speech-to-Text System",
    points: ["Whisper got too many words wrong, so I fine-tuned it on Common Voice.", "Word errors fell from about 15% to 9.1%."],
  },
  {
    id: "crash",
    name: "Colorado Crash Analysis",
    subtitle: "Traffic Safety Study",
    points: [
      "Studied 1.6M+ crash records to find what makes crashes serious.",
      "The ML model hit 85% accuracy, linking age, injury severity and vehicle count.",
    ],
  },
  {
    id: "saleslens",
    name: "SalesLens",
    subtitle: "Retail Sales Analytics",
    when: "Nov 2026",
    points: [
      "Cleaned 541,909 sales records; kept returns as negatives to avoid counting about £245K of cancelled sales.",
      "Built SQL views and answered 6 business questions on PostgreSQL (AWS RDS).",
      "Repeat-buyer model: 65% recall vs 38% for a simple rule, at the same 75% precision.",
      "Live Tableau dashboard plus a Power BI customer dashboard and an auto-generated Excel report.",
    ],
    links: [
      { label: "Case study", href: "/products/saleslens" },
      {
        label: "Live dashboard",
        href: "https://public.tableau.com/app/profile/saurav.changde/viz/SalesLens_17957389580210/SalesLensRetailSalesOverview",
      },
      { label: "Code", href: "https://gitlab.com/sauravchangde/saleslens" },
    ],
  },
  {
    id: "leadlatch",
    name: "LeadLatch",
    subtitle: "Voice-AI Lead Capture",
    points: [
      "An AI phone agent (Retell) answers calls for home-service businesses, notes the problem and books a time.",
      "When a call ends, a signed webhook saves the caller, issue, booked slot and transcript as a lead.",
      "A dashboard moves each lead from new to contacted, booked and closed.",
    ],
    links: [{ label: "Code", href: "https://github.com/sauravchangde/leadlatch" }],
  },
  {
    id: "opsai",
    name: "OpsAI Hub",
    subtitle: "AI Use-Case Portfolio for Industrial Operations",
    points: [
      "A Flask app that scores each AI idea on business value and effort and ranks them for steering reviews.",
      "An Azure OpenAI proof of concept turns an insulation inspection report into a damage list and a draft repair order, approved by a supervisor.",
      "Tracks how many AI findings supervisors keep, edit or remove. Live on Azure.",
    ],
    links: [
      { label: "Case study", href: "/products/opsaihub" },
      { label: "Live app", href: "https://opsai-hub-9gyipu.greenpond-f8c0b5bc.eastus2.azurecontainerapps.io" },
      { label: "Code", href: "https://github.com/sauravchangde/opsai-hub" },
    ],
  },
];

// ---------------------------------------------------------------- life outside work

export const events: CosmicEvent[] = [
  {
    id: "cdpc",
    kind: "binary",
    category: "extra",
    mapLabel: "Career Development and Placement Cell",
    tag: "Binary stars · College, India · 4 years",
    title: "Career Development and Placement Cell",
    org: "RCOEM (Shri Ramdeobaba College of Engineering and Management) · 4 years",
    text: "Handled campus placement drives and helped seniors and batchmates get placed.",
  },
  {
    id: "reverie",
    kind: "aurora",
    category: "extra",
    mapLabel: "Readers' Reverie",
    tag: "Aurora · College, India",
    title: "Readers' Reverie",
    org: "Literary club, RCOEM",
    text: "Member of the college literary club.",
  },
  {
    id: "semicolon",
    kind: "nebula",
    category: "extra",
    mapLabel: "Semicolon tech club",
    tag: "Nebula · College, India",
    title: "Semicolon tech club",
    org: "IT department, RCOEM",
    text: "Organized the club’s literary event and gave students from my own and other campuses a platform.",
  },
  {
    id: "cups",
    kind: "comet",
    category: "extra",
    mapLabel: "Literary and Sports Cups",
    tag: "Comet · College, India",
    title: "Literary Cup and Sports Cup",
    org: "Represented the IT department",
    text: "Debate in the Literary Cup; athletics and football in the Sports Cup.",
  },
  {
    id: "quasar",
    kind: "quasar",
    category: "edu",
    mapLabel: "RCOEM graduation",
    tag: "Quasar · India, ~2020",
    title: "Graduated from RCOEM",
    org: "Shri Ramdeobaba College of Engineering and Management",
    text: "The end of the college years in India, just before the first job.",
    flash: "RCOEM",
  },
  {
    id: "isa",
    kind: "meteor",
    category: "extra",
    mapLabel: "Diwali · Ganesh Chaturthi · Holi",
    tag: "Meteor shower · US, CU Denver",
    title: "Indian Students Association",
    org: "CU Denver",
    text: "Volunteered to organize Diwali, Ganesh Chaturthi and Holi events.",
  },
  {
    id: "dhol",
    kind: "pulsar",
    category: "extra",
    mapLabel: "Dhol Tasha Pathak",
    tag: "Pulsar · US",
    title: "Dhol Tasha Pathak",
    org: "Drummer in a traditional Maharashtrian drum troupe",
    text: "Keeping the beat at community celebrations.",
  },
  {
    id: "npo",
    kind: "station",
    category: "extra",
    mapLabel: "Denver nonprofits",
    tag: "Space station flyby · US, Denver",
    title: "Denver nonprofits",
    org: "Cultural events",
    text: "Helped several Denver nonprofits run cultural events.",
  },
  {
    id: "lp",
    kind: "eclipse",
    category: "extra",
    mapLabel: "Linkin Park concert",
    tag: "Solar eclipse · US",
    title: "Linkin Park concert",
    org: "Live in concert",
    text: "Saw Linkin Park live.",
  },
  {
    id: "isha",
    kind: "hole",
    category: "spirit",
    mapLabel: "Inner Engineering",
    tag: "Black hole · US",
    title: "Isha Volunteer",
    org: "Inner Engineering Program, Isha Foundation, US",
    text: "Coordinated games so every participant was involved, and helped prepare food.",
  },
  {
    id: "cud",
    kind: "supernova",
    category: "edu",
    mapLabel: "CU Denver graduation",
    tag: "Supernova · US, ~2025",
    title: "Graduated from CU Denver",
    org: "University of Colorado Denver",
    text: "The big moment of the US chapter.",
    flash: "CU Denver",
  },
];

// ---------------------------------------------------------------- the route, in time order

const chapter = (c: Chapter): VoyageStop => ({ type: "chapter", chapter: c });
const job = (id: string): VoyageStop => ({ type: "job", id });
const project = (id: string): VoyageStop => ({ type: "project", id });
const event = (id: string): VoyageStop => ({ type: "event", id });

export const voyage: VoyageStop[] = [
  chapter({
    name: "College years",
    place: "RCOEM, India",
    years: "~2016 – 2020",
    fromYear: 2016,
    toYear: 2020.8,
    approx: true,
    tick: "College",
    intro: {
      kick: "Andromeda · college years in India",
      title: "The spiral arm",
      text: "First, the college years at RCOEM, then the first job.",
    },
  }),
  event("cdpc"),
  event("reverie"),
  event("semicolon"),
  event("cups"),
  event("quasar"),

  chapter({ name: "First jobs", place: "LTIMindtree, India", years: "2020 – 2023", fromYear: 2020.9, toYear: 2023.5 }),
  job("trainee"),
  job("ltim"),

  chapter({
    name: "Studies and life in the US",
    place: "CU Denver",
    years: "~2023 – 2025",
    fromYear: 2023.5,
    toYear: 2025.8,
    approx: true,
    tick: "US",
    intro: {
      kick: "2023 · Cruising on",
      title: "The US chapter",
      text: "New country, new events along the way, then the next jobs in Denver.",
    },
  }),
  event("isa"),
  event("dhol"),
  project("ucdctf"),
  event("npo"),
  event("lp"),
  project("vocal"),
  event("isha"),
  project("crash"),
  event("cud"),

  chapter({ name: "Working in Denver", place: "MyMech, Arterial", years: "2025 – 2026", fromYear: 2025.8, toYear: 2026.8 }),
  job("mymech"),
  job("arterial"),

  chapter({
    name: "Recent projects",
    place: "Side projects",
    years: "2026",
    fromYear: 2026.8,
    toYear: 2026.95,
    tick: "Recent projects",
  }),
  project("saleslens"),
  project("leadlatch"),
  project("opsai"),
];
