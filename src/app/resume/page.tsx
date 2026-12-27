import Link from "next/link";
import { Fragment } from "react";
import { CopyEmailLink } from "~/components/copy-email";
import { NameHeading } from "~/components/name-heading";
import { SubBadge } from "~/components/sub-badge";
import { Blurb } from "~/components/work/blurb";
import {
  resume,
  type Entry,
  type Labeled,
  type Link as ResumeLink,
  type When as EntryWhen,
} from "~/content/resume";
import { SITE_URL } from "~/lib/site";
import { TwitchSub } from "~/lib/twitch-sub";

/** The page is static: this is when it was built, and SubBadge corrects the count from there. */
const BUILT = new Date();

const linkClass = "underline underline-offset-4";

/** The résumé names the site in full, for the PDF; here that is home. */
function Anchor({ href, text }: ResumeLink) {
  return href === SITE_URL ? (
    <Link href="/" className={linkClass}>
      {text}
    </Link>
  ) : (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
    >
      {text}
    </a>
  );
}

function Text({ children }: { children: string }) {
  return Blurb.parse(children).map((segment, index) =>
    segment.kind === "link" ? (
      <Anchor key={index} href={segment.href} text={segment.text} />
    ) : (
      segment.text
    ),
  );
}

function When({ when }: { when: EntryWhen }) {
  return (
    <p>
      <em>
        {typeof when === "string" ? (
          when
        ) : (
          <SubBadge initial={TwitchSub.months(BUILT)} />
        )}
      </em>
    </p>
  );
}

function Heading({ entry }: { entry: Entry }) {
  return (
    <div className="resume-role">
      <h3>
        {entry.title}
        <span className="resume-sep">,</span>{" "}
        <span className="resume-org">{entry.org}</span>
      </h3>
      {entry.when === undefined ? null : <When when={entry.when} />}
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

export default function ResumePage() {
  return (
    <>
      <NameHeading />
      {/* On a phone the place and address take one line, the links the next. */}
      <p>
        {resume.location.replaceAll(" ", "\u00a0")}
        {"\u00a0· "}
        <CopyEmailLink />
        <span className="resume-sep">{"\u00a0·"}</span>
        <br className="resume-break" />{" "}
        {resume.links.map((link, index) => (
          <Fragment key={link.href}>
            {index === 0 ? null : "\u00a0· "}
            <Anchor {...link} />
          </Fragment>
        ))}
      </p>
      <p>
        <Text>{resume.summary}</Text>
      </p>
      <hr />
      <h2>Work Experience</h2>
      {resume.work.map((role) => (
        <Fragment key={role.when}>
          <Heading entry={role} />
          <ul>
            {role.points.map((point) => (
              <li key={point}>
                <Text>{point}</Text>
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
      <hr />
      <h2>Projects</h2>
      <LabeledList items={resume.projects} />
      <hr />
      <h2>Technical Skills</h2>
      <LabeledList items={resume.skills} />
      <hr />
      <h2>Education</h2>
      {resume.education.map((entry) => (
        <Heading key={entry.title} entry={entry} />
      ))}
      <hr />
      <h2>Extracurricular Achievements</h2>
      {resume.extracurricular.map((entry) => (
        <Heading key={entry.title} entry={entry} />
      ))}
    </>
  );
}
