import { resume } from "~/content/resume";
import { ResumePdf } from "~/lib/resume-pdf";

/** Drawn at build, then again at most daily, for the running Twitch count. */
export const dynamic = "force-static";
export const revalidate = 86_400;

export async function GET() {
  const pdf = await ResumePdf.draw(resume, new Date());
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      // Opens in the browser's viewer, and saves from there under a name that says whose it is.
      "Content-Disposition": 'inline; filename="augie-luebbers-resume.pdf"',
    },
  });
}
