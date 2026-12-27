import { DEFAULT_APP_TITLE, EMAIL, GITHUB_URL, SITE_URL } from "~/lib/site";

/**
 * The résumé. This file is the only place to edit it: the page (/resume), the
 * PDF (/resume.pdf) and the Markdown (/resume.md) are all drawn from here.
 *
 * - Text is one line and supports inline links: `[text](https://...)`.
 * - The PDF has to fit one US Letter page. The build and `bun test` both fail
 *   when it doesn't.
 */
export interface Resume {
  name: string;
  location: string;
  email: string;
  links: Link[];
  summary: string;
  work: Role[];
  projects: Labeled[];
  skills: Labeled[];
  education: Entry[];
  extracurricular: Entry[];
}

export interface Link {
  text: string;
  href: string;
}

/** Something held or earned somewhere: a job, a degree, a rank. */
export interface Entry {
  title: string;
  org: string;
  when?: When;
}

/** A date as it reads, or the running count of months subscribed to Theo on Twitch. */
export type When = string | { kind: "twitch-sub" };

export interface Role extends Entry {
  when: string;
  points: string[];
}

/** A line led by its label. The label may be an inline link. */
export interface Labeled {
  label: string;
  text: string;
}

export const resume: Resume = {
  name: DEFAULT_APP_TITLE,
  location: "Pensacola, FL",
  email: EMAIL,
  links: [
    { text: "augie.gg", href: SITE_URL },
    { text: "github.com/AugusDogus", href: GITHUB_URL },
  ],
  summary:
    "I lead AMLI.com and built Ask AMLI, the company's internal AI assistant. On my own time I build and ship products, including a salvage yard search engine with paid plans and an end-to-end encrypted messenger.",
  work: [
    {
      title: "Senior Software Developer",
      org: "AMLI, via Provalus (Remote)",
      when: "Jan 2023 – Present",
      points: [
        "Lead maintainer and primary point of contact for [AMLI.com](https://www.amli.com), responsible for architecture, reliability, and delivery.",
        "Designed and led the migration from Create React App to Next.js with TypeScript, Tailwind, tRPC, and shadcn/ui. The first migrated page cut Speed Index from 6.1s to 1.1s and Total Blocking Time from 2,940ms to 620ms.",
        "Designed and built Ask AMLI, an internal AI assistant with role-scoped access to company data, Power BI, and financial reporting. It rolled out company-wide in October 2026 and passed 120 active users in its first month.",
        "Architected the CI/CD pipelines in Azure DevOps and cut build and deploy time from over 30 minutes to about 6.",
        "Built the test suites: 110+ end-to-end Playwright tests on AMLI.com that run on every pull request and nightly, and 2,000+ automated tests on Ask AMLI.",
        "Instrumented AMLI.com with Sentry for error tracking, performance monitoring, and cache observability.",
        "Led the team's adoption of AI-assisted development: introduced Cursor and CodeRabbit, then convinced leadership to move to T3 Code on agent subscriptions as usage outgrew metered plans, and to enroll the whole team in [MEGA](https://mega.dev).",
        "Reviewed code for and mentored developers at every level, senior engineers included, upskilling the team on TypeScript, React, and AI-assisted workflows. Interviewed developer candidates.",
        "Worked directly with Marketing, leadership, and external vendors to shape requirements and unblock delivery.",
      ],
    },
    {
      title: "Software Developer",
      org: "AMLI, via Provalus (Remote)",
      when: "Jun 2020 – Dec 2022",
      points: [
        "Shipped floor plan, image, form, and tour scheduling features on the legacy React site.",
        "Rebuilt Prismic content caching on Redis with webhook invalidation, after which 503 downtime alerts fell from 24 in four months to near zero.",
        "Set up Dependabot on Azure Pipelines for automated dependency updates, and wrote and maintained unit tests.",
        "Resolved production issues, accessibility findings, and UI bugs, and helped teammates estimate sprint work.",
      ],
    },
    {
      title: "Junior Software Developer",
      org: "University of West Florida",
      when: "Jan 2017 – Jul 2019",
      points: [
        "Designed and built a multi-platform Progressive Web App for web, Android, and iOS, used by faculty, staff, and students.",
        "Translated UI/UX designs into frontend components and tested the app for quality and correctness.",
      ],
    },
  ],
  projects: [
    {
      label: "[junkyardindex.com](https://junkyardindex.com)",
      text: "One search across salvage yard inventory nationwide, with alerts when a match arrives. 220k+ vehicles across 200+ yards and seven inventory networks, with paid plans.",
    },
    {
      label: "[whisp.chat](https://whisp.chat)",
      text: "Ephemeral photos, videos, and messages for close friends. End-to-end encrypted with MLS (RFC 9420) via OpenMLS in Rust, bridged to React Native.",
    },
    {
      label: "[opentab.sh](https://opentab.sh)",
      text: "Sends tabs between a browser and a phone. iOS, Android, and a browser extension on one tRPC API, with tabs arriving live over SSE.",
    },
    {
      label: "[multiplex](https://github.com/AugusDogus/multiplex)",
      text: "Synced Plex watch parties, built after Plex retired Watch Together. Native GameCube and Wii clients in C (H.264 over HLS, TLS 1.2), in sync with web viewers.",
    },
    {
      label: "Open source",
      text: "Upstream contributions to [Bun](https://github.com/oven-sh/bun/pull/8875), [T3 Code](https://github.com/pingdotgg/t3code/pull/7421), [Tunarr](https://github.com/chrisbenincasa/tunarr/pull/1039), [Electrobun](https://github.com/blackboardsh/electrobun/pull/83), [Portless](https://github.com/vercel-labs/portless/pull/122), and [swagger-typescript-api](https://github.com/acacode/swagger-typescript-api/pull/1046).",
    },
  ],
  skills: [
    {
      label: "Languages",
      text: "TypeScript/JavaScript, Rust, C, C#, Python, Kotlin, Swift, Zig",
    },
    {
      label: "Frontend & Mobile",
      text: "React, Next.js, TanStack Start, Astro, Tailwind CSS, shadcn/ui, React Native, Expo",
    },
    {
      label: "Backend & AI",
      text: "Node.js, Bun, Hono, Fastify, Express.js, tRPC, GraphQL, Effect, Better Auth, AI SDK, MCP",
    },
    {
      label: "Data",
      text: "PostgreSQL, MS SQL, SQLite/libSQL, Redis, Prisma, Drizzle, Kysely, Algolia",
    },
    {
      label: "Testing & Delivery",
      text: "Playwright, Sentry, PostHog, Git/GitHub, GitHub Actions, Azure DevOps, Vercel, Cloudflare, Docker",
    },
    {
      label: "Also",
      text: "Unity, WebGL/GLSL, Ghidra, Linux desktop (GTK4, GNOME Shell)",
    },
  ],
  education: [
    {
      title: "B.S. Computer Science (Incomplete)",
      org: "University of West Florida",
    },
  ],
  extracurricular: [
    { title: "Eagle Scout", org: "Troop 400", when: "Feb 2017" },
    {
      title: "Community member",
      org: "t3.gg (Theo Browne)",
      when: { kind: "twitch-sub" },
    },
  ],
};
