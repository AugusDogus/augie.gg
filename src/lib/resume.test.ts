import { describe, expect, test } from "bun:test";
import { resume } from "~/content/resume";
import { Resume } from "./resume";
import { ResumePdf } from "./resume-pdf";

const NOW = new Date("2026-12-27T12:00:00Z");

describe("Resume.when", () => {
  test("keeps a written date", () => {
    expect(Resume.when("Feb 2017", NOW)).toBe("Feb 2017");
  });

  test("counts the Twitch subscription up to now", () => {
    expect(Resume.when({ kind: "twitch-sub" }, NOW)).toBe(
      "Twitch sub for 55 months",
    );
  });
});

describe("Resume.markdown", () => {
  test("sets every part of a résumé", () => {
    expect(
      Resume.markdown(
        {
          name: "Sam Carter",
          location: "Austin, TX",
          email: "sam@example.com",
          links: [{ text: "example.com", href: "https://example.com" }],
          summary: "I build things.",
          work: [
            {
              title: "Engineer",
              org: "Acme",
              when: "Jan 2020 – Present",
              points: ["Shipped [it](https://example.com/it).", "Fixed it."],
            },
          ],
          projects: [
            { label: "[app](https://example.com/app)", text: "An app." },
          ],
          skills: [{ label: "Languages", text: "C, Rust" }],
          education: [{ title: "B.S.", org: "State" }],
          extracurricular: [
            { title: "Member", org: "Club", when: { kind: "twitch-sub" } },
          ],
        },
        NOW,
      ),
    ).toBe(`# Sam Carter

Austin, TX · [sam@example.com](mailto:sam@example.com) · [example.com](https://example.com)

I build things.

## Work Experience

### Engineer, Acme

_Jan 2020 – Present_

- Shipped [it](https://example.com/it).
- Fixed it.

## Projects

- **[app](https://example.com/app):** An app.

## Technical Skills

- **Languages:** C, Rust

## Education

### B.S., State

## Extracurricular Achievements

### Member, Club

_Twitch sub for 55 months_
`);
  });
});

describe("ResumePdf.draw", () => {
  test("fits the résumé on one page", async () => {
    const pdf = await ResumePdf.draw(resume, NOW);
    expect(ResumePdf.pages(pdf)).toBe(1);
  });

  test("refuses a résumé that runs past one page", async () => {
    const long = {
      ...resume,
      skills: Array.from({ length: 80 }, (_, index) => ({
        label: `Skill ${index}`,
        text: "Something.",
      })),
    };
    const failure = await ResumePdf.draw(long, NOW).then(
      () => null,
      (error: unknown) => error,
    );
    expect(String(failure)).toContain("has to fit one");
  });
});
