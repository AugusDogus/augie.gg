import { unstable_cache } from "next/cache";
import { z } from "zod";

const GITHUB_LOGIN = "AugusDogus";
const ENDPOINT = "https://api.github.com/graphql";

/** One day. The calendar only changes at day granularity. */
const REVALIDATE_SECONDS = 86_400;
/** How long a page drawn without a current calendar stands before it tries again. */
const RETRY_SECONDS = 300;

/**
 * No date arguments: `contributionsCollection` defaults to the trailing twelve
 * months, so the window moves with the calendar instead of being pinned.
 */
const QUERY = `
  query ContributionCalendar($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              weekday
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

const contributionLevelSchema = z.enum([
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
]);

/**
 * GitHub's own shade for the day. It buckets by quartiles of the user's
 * contribution counts, so one outlier day doesn't wash out the rest.
 */
export type ContributionLevel = z.infer<typeof contributionLevelSchema>;

const responseSchema = z.object({
  data: z.object({
    user: z
      .object({
        contributionsCollection: z.object({
          contributionCalendar: z.object({
            totalContributions: z.number(),
            weeks: z.array(
              z.object({
                contributionDays: z.array(
                  z.object({
                    date: z.string(),
                    weekday: z.number().int().min(0).max(6),
                    contributionCount: z.number(),
                    contributionLevel: contributionLevelSchema,
                  }),
                ),
              }),
            ),
          }),
        }),
      })
      .nullable(),
  }),
});

export type ContributionDay = {
  /** Calendar date, `YYYY-MM-DD`. */
  date: string;
  count: number;
  level: ContributionLevel;
};

export type ContributionCalendar = {
  total: number;
  /**
   * Weeks as columns, each a fixed 7 slots indexed by weekday (Sun..Sat).
   * `null` marks a day outside the window, which happens on the partial first
   * and last weeks. Callers render those as blanks to keep the grid aligned.
   */
  weeks: (ContributionDay | null)[][];
  firstDay: string;
  lastDay: string;
};

export type CalendarResult =
  | { ok: true; calendar: ContributionCalendar }
  | { ok: false; reason: string };

/**
 * The calendar, kept for a day. A failure is thrown rather than returned, since
 * only what returns is kept: GitHub answers a rate limit with a 200, which the
 * fetch cache would hold on to like any other.
 */
const keptCalendar = unstable_cache(
  async (): Promise<{ calendar: ContributionCalendar; readAt: number }> => {
    const result = await requestCalendar();
    if (!result.ok) throw new Error(result.reason);
    return { calendar: result.calendar, readAt: Date.now() };
  },
  ["contribution-calendar"],
  { revalidate: REVALIDATE_SECONDS },
);

/**
 * A page lives as long as the shortest-lived thing it reads, so reading this
 * brings it back in minutes instead of a day: after a failure, and when it was
 * drawn from an expired calendar, which is handed over while a new one is
 * requested behind it.
 */
const retrySoon = unstable_cache(
  async () => null,
  ["contribution-calendar-retry"],
  { revalidate: RETRY_SECONDS },
);

/** Reads the public contribution calendar; needs a GITHUB_TOKEN with no scopes. */
export async function fetchContributionCalendar(): Promise<CalendarResult> {
  // Nothing to retry: only a deploy with a token changes this.
  if (!process.env.GITHUB_TOKEN)
    return {
      ok: false,
      reason:
        "GITHUB_TOKEN is not set, so the contribution graph is hidden. Add a classic token with no scopes to show it.",
    };
  try {
    const { calendar, readAt } = await keptCalendar();
    if (Date.now() - readAt >= REVALIDATE_SECONDS * 1000) await retrySoon();
    return { ok: true, calendar };
  } catch (cause) {
    await retrySoon();
    return {
      ok: false,
      reason: cause instanceof Error ? cause.message : String(cause),
    };
  }
}

async function requestCalendar(): Promise<CalendarResult> {
  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: QUERY,
        variables: { login: GITHUB_LOGIN },
      }),
      cache: "no-store",
    });
  } catch (cause) {
    return {
      ok: false,
      reason: `Could not reach ${ENDPOINT}: ${String(cause)}`,
    };
  }

  if (!response.ok) {
    // 401/403 here almost always means the token is missing, expired, or
    // revoked; GitHub returns 403 for unauthenticated GraphQL requests.
    return {
      ok: false,
      reason: `GitHub GraphQL returned ${response.status} ${response.statusText}. Check that GITHUB_TOKEN is valid.`,
    };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch (cause) {
    return {
      ok: false,
      reason: `GitHub GraphQL returned ${response.status} with a body that is not JSON: ${String(cause)}`,
    };
  }
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success)
    return {
      ok: false,
      reason: `Unexpected GitHub GraphQL response shape: ${parsed.error.message}`,
    };

  const user = parsed.data.data.user;
  if (user === null)
    return { ok: false, reason: `GitHub user "${GITHUB_LOGIN}" not found.` };

  const calendar = user.contributionsCollection.contributionCalendar;
  const days = calendar.weeks.flatMap((week) => week.contributionDays);
  const firstDay = days.at(0);
  const lastDay = days.at(-1);
  if (firstDay === undefined || lastDay === undefined)
    return {
      ok: false,
      reason: "GitHub returned an empty contribution calendar.",
    };

  const weeks = calendar.weeks.map((week) => {
    const column: (ContributionDay | null)[] = Array.from(
      { length: 7 },
      () => null,
    );
    for (const day of week.contributionDays)
      column[day.weekday] = {
        date: day.date,
        count: day.contributionCount,
        level: day.contributionLevel,
      };
    return column;
  });

  return {
    ok: true,
    calendar: {
      total: calendar.totalContributions,
      weeks,
      firstDay: firstDay.date,
      lastDay: lastDay.date,
    },
  };
}
