import { resume } from "~/content/resume";
import { Resume } from "~/lib/resume";

/** Drawn at build, then again at most daily, for the running Twitch count. */
export const dynamic = "force-static";
export const revalidate = 86_400;

export function GET() {
  return new Response(Resume.markdown(resume, new Date()), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
