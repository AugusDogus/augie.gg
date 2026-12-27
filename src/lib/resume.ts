import type { Entry, Labeled, Resume as Source, When } from "~/content/resume";
import { TwitchSub } from "~/lib/twitch-sub";

/** `**label:** text`, with the label's link kept inside the bold. */
const labeled = ({ label, text }: Labeled) => `- **${label}:** ${text}`;

const heading = (entry: Entry, now: Date) =>
  `### ${entry.title}, ${entry.org}${
    entry.when === undefined ? "" : `\n\n_${Resume.when(entry.when, now)}_`
  }`;

export const Resume = {
  /** Where the site serves each form of it. */
  PDF_HREF: "/resume.pdf",
  MARKDOWN_HREF: "/resume.md",
  /** A date in words, with the running count read off `now`. */
  when(when: When, now: Date): string {
    return typeof when === "string"
      ? when
      : `Twitch sub for ${TwitchSub.months(now)} months`;
  },
  /** The résumé as Markdown, for pasting into other tools and for agents. */
  markdown(source: Source, now: Date): string {
    const contact = [
      source.location,
      `[${source.email}](mailto:${source.email})`,
      ...source.links.map(({ text, href }) => `[${text}](${href})`),
    ].join(" · ");
    return `${[
      `# ${source.name}`,
      contact,
      source.summary,
      "## Work Experience",
      ...source.work.flatMap((role) => [
        heading(role, now),
        role.points.map((point) => `- ${point}`).join("\n"),
      ]),
      "## Projects",
      source.projects.map(labeled).join("\n"),
      "## Technical Skills",
      source.skills.map(labeled).join("\n"),
      "## Education",
      ...source.education.map((entry) => heading(entry, now)),
      "## Extracurricular Achievements",
      ...source.extracurricular.map((entry) => heading(entry, now)),
    ].join("\n\n")}\n`;
  },
} as const;
