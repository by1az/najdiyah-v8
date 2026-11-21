// Netlify Edge Function: adds the Najdiyah theme to every page without touching the Next.js code.
// - /home (and a first visit to "/") shows the new landing page
// - every HTML page gets the fonts, theme.css, dict.js and theme.js
import type { Config, Context } from "@netlify/edge-functions";

const INJECT =
  '<link rel="preconnect" href="https://fonts.googleapis.com">' +
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@400;700&family=Tajawal:wght@400;500;700;800&display=swap">' +
  '<link rel="stylesheet" href="/__theme/theme.css">' +
  '<script src="/__theme/dict.js"></script><script src="/__theme/kdict.js"></script><script src="/__theme/theme.js" defer></script>';

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const accept = req.headers.get("accept") || "";
  const isDoc = accept.includes("text/html") && !req.headers.get("rsc");
  const ref = req.headers.get("referer") || "";
  const internal = ref.startsWith(url.origin);

  if (isDoc && (url.pathname === "/home" || url.pathname === "/home/" || (url.pathname === "/" && !internal && !url.searchParams.has("app")))) {
    return context.rewrite("/__theme/landing.html");
  }

  const res = await context.next();
  const type = res.headers.get("content-type") || "";
  if (!type.includes("text/html")) return res;

  const html = await res.text();
  if (html.includes("/__theme/theme.css")) return new Response(html, res);
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  return new Response(html.replace("</head>", INJECT + "</head>"), { status: res.status, headers });
};

export const config: Config = {
  path: "/*",
  excludedPath: ["/_next/*", "/__theme/*", "/api/*", "/storage/*", "/*.ico", "/*.png", "/*.jpg", "/*.svg", "/*.webp"],
};
