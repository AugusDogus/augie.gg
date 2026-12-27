import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { render } from "takumi-pdf";
import { Blurb } from "~/components/work/blurb";
import type { Entry, Labeled, Resume as Source } from "~/content/resume";
import { Resume } from "~/lib/resume";

/**
 * The résumé set for paper: black on white, one US Letter page. Sizes are
 * points, as on the page's own print styles (resume.css).
 */
const CSS = `
  .sheet { font-family: Inter; font-size: 9.5pt; line-height: 1.15; letter-spacing: -0.006em; color: #000; }
  a { color: inherit; text-decoration: none; }
  h1, h2, h3, p, ul { margin: 0; padding: 0; }
  h1 { font-size: 22pt; font-weight: 600; line-height: 1.1; letter-spacing: -0.03em; margin-bottom: 4pt; }
  p { margin-bottom: 6pt; }
  h2 { font-size: 11.5pt; font-weight: 600; line-height: 1.2; letter-spacing: -0.015em; margin-bottom: 3pt; }
  .section { border-top: 1px solid #bbb; margin-top: 4pt; padding-top: 5pt; }
  .entry { display: flex; justify-content: space-between; align-items: baseline; margin: 4pt 0 2pt; }
  h3 { font-size: 10pt; font-weight: 500; line-height: 1.2; letter-spacing: -0.01em; }
  .org { font-weight: 400; }
  .when { font-size: 9pt; font-variant-numeric: tabular-nums; white-space: nowrap; }
  ul { list-style: disc; padding-left: 12pt; margin-top: 2pt; }
  li { padding-left: 1pt; margin-bottom: 0.75pt; }
  strong { font-weight: 500; }
`;

/** CSS pixels: 0.4in above and below, 0.5in at the sides. */
const MARGIN = { top: 38.4, bottom: 38.4, left: 48, right: 48 };

function Text({ children }: { children: string }) {
  return Blurb.parse(children).map((segment, index) =>
    segment.kind === "link" ? (
      <a key={index} href={segment.href}>
        {segment.text}
      </a>
    ) : (
      segment.text
    ),
  );
}

function Heading({ entry, now }: { entry: Entry; now: Date }) {
  return (
    <div className="entry">
      <h3>
        {entry.title}, <span className="org">{entry.org}</span>
      </h3>
      {entry.when === undefined ? null : (
        <span className="when">{Resume.when(entry.when, now)}</span>
      )}
    </div>
  );
}

function LabeledList({ items }: { items: Labeled[] }) {
  return (
    <ul>
      {items.map(({ label, text }) => (
        <li key={label}>
          <strong>
            <Text>{label}</Text>:
          </strong>{" "}
          <Text>{text}</Text>
        </li>
      ))}
    </ul>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Sheet({ source, now }: { source: Source; now: Date }) {
  return (
    <main className="sheet">
      <h1>{source.name}</h1>
      <p>
        {source.location} ·{" "}
        <a href={`mailto:${source.email}`}>{source.email}</a>
        {source.links.map(({ text, href }) => (
          <span key={href}>
            {" "}
            · <a href={href}>{text}</a>
          </span>
        ))}
      </p>
      <p>
        <Text>{source.summary}</Text>
      </p>
      <Section title="Work Experience">
        {source.work.map((role) => (
          <div key={role.when}>
            <Heading entry={role} now={now} />
            <ul>
              {role.points.map((point) => (
                <li key={point}>
                  <Text>{point}</Text>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Section>
      <Section title="Projects">
        <LabeledList items={source.projects} />
      </Section>
      <Section title="Technical Skills">
        <LabeledList items={source.skills} />
      </Section>
      <Section title="Education">
        {source.education.map((entry) => (
          <Heading key={entry.title} entry={entry} now={now} />
        ))}
      </Section>
      <Section title="Extracurricular Achievements">
        {source.extracurricular.map((entry) => (
          <Heading key={entry.title} entry={entry} now={now} />
        ))}
      </Section>
    </main>
  );
}

export const ResumePdf = {
  /** Pages in a PDF: each is an object of this type; the page tree's is /Pages. */
  pages(pdf: Uint8Array): number {
    return (
      Buffer.from(pdf)
        .toString("latin1")
        .match(/\/Type\s*\/Page\b/g)?.length ?? 0
    );
  },
  /** Sets the résumé on paper, or throws if it needs a second page. */
  async draw(source: Source, now: Date) {
    const pdf = await render(<Sheet source={source} now={now} />, {
      size: "letter",
      margin: MARGIN,
      css: CSS,
      fonts: [
        {
          name: "Inter",
          data: await readFile(
            join(process.cwd(), "src/assets/fonts/inter-latin.woff2"),
          ),
        },
      ],
      outline: true,
      lang: "en",
      metadata: {
        title: `${source.name}, résumé`,
        authors: [source.name],
      },
    });
    const pages = ResumePdf.pages(pdf);
    if (pages !== 1)
      throw new Error(
        `The résumé came to ${pages} pages, and it has to fit one. Tighten src/content/resume.ts.`,
      );
    return pdf;
  },
} as const;
