/**
 * Everything the space journey shows lives in this one file.
 *
 * Skim mode flies through `jobs` in order and shows each job's two `skim` highlights.
 * Explore mode scatters every job, project and event at random on each visit,
 * so there are no coordinates to maintain.
 *
 * To add a project: add an entry to `projects`.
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
  /** The two highlights Skim mode shows, one planet each */
  skim: [Achievement, Achievement];
  /** Every planet, shown in Explore mode */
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
}

// ---------------------------------------------------------------- profile

export const profile = {
  firstName: "Saurav",
  lastName: "Changde",
  title: "Software Developer",
  location: "Aurora, CO",
  tagline: "Software developer. Cloud, backend and applied AI.",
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
    films: "Interstellar, Star Wars",
    books: "Harry Potter",
  },
  quote: {
    text: "Peace is happiness at rest; happiness is peace in motion.",
    by: "Naval Ravikant",
  },
};

// ---------------------------------------------------------------- jobs

export const jobs: Job[] = [
  {
    id: "ltim",
    short: "LTIMindtree",
    company: "LTIMindtree",
    role: "Engineer - Cloud Services and Software",
    place: "Pune, India",
    period: "Jul 2021 – Jun 2023",
    star: "yellow",
    skim: [
      { title: "Cost savings", detail: "Saved about $480K by shutting down 20+ unused servers.", planet: "ice" },
      {
        title: "Release automation",
        detail: "Automated releases with Jenkins, Docker and Python. Deploys got 20% faster.",
        planet: "lava",
        tools: ["Jenkins", "Docker", "Python"],
      },
    ],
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
    skim: [
      {
        title: "Lower AI costs",
        detail: "Built a RAG step that feeds the AI only that car’s documents, which cut AI costs.",
        planet: "gas",
        tools: ["Python", "RAG"],
      },
      { title: "Parts inventory", detail: "Built an inventory system so garages can track their spare-parts stock.", planet: "rocky" },
    ],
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
    skim: [
      {
        title: "Smarter road data",
        detail: "Cut stored road data by 94% while still finding 93% of road signs.",
        planet: "ice",
        tools: ["AWS S3"],
      },
      { title: "City partnership", detail: "Worked weekly with the City of Boulder on the dashboard their crews use.", planet: "ocean" },
    ],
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
  },
];
