/** @type {import("next").NextConfig} */
const nextConfig = {
  reactCompiler: true,
  // Bundled, its WebAssembly loader matches every file in the repository and
  // pulls them all into the résumé PDF's function.
  serverExternalPackages: ["takumi-pdf"],
  // The project cards are drawn at build and served as files. Their route
  // reads each capture by a path it works out, which would otherwise pull
  // every capture and video into its function.
  outputFileTracingExcludes: { "/og/**": ["./public/work/**/*"] },
  // A link to an open project, `/?p=<title>`, is served by the page that
  // carries that project's link preview. The address stays as it is.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          has: [{ type: "query", key: "p", value: "(?<project>.+)" }],
          destination: "/p/:project",
        },
      ],
    };
  },
  // That page's own address opens nothing, so a visit to it goes to the link it stands for.
  async redirects() {
    return [
      { source: "/p/:title*", destination: "/?p=:title*", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // KiCad files are text, but go out as octet-stream, which neither
        // `next start` nor Vercel compresses: as text they shrink to a fifth.
        source: "/work/:project/:file(.+\\.kicad_(?:pcb|sch))",
        headers: [{ key: "Content-Type", value: "text/plain; charset=utf-8" }],
      },
    ];
  },
};

export default nextConfig;
