import { resume } from "~/content/resume";
import { Resume } from "~/lib/resume";

/** Drawn once, at build, and served as a file. */
export const dynamic = "force-static";

export function GET() {
  return new Response(Resume.markdown(resume, new Date()), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
