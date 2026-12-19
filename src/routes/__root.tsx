import { Outlet, createRootRoute, useRouter, HeadContent, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";

import siteCss from "../site.css?url";
import { Shell } from "../components/Shell";

const TITLE = "SEVEN HOMES";
const DESCRIPTION = "Resale apartments, studios and villas in Taj City and Sarai, with the full payment plan for every unit.";
const FAVICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#12343b"/><text x="32" y="45" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="38" fill="#ff5a3c">7</text></svg>',
  );

function NotFoundComponent() {
  return (
    <div className="band" style={{ textAlign: "center", paddingBlock: 80 }}>
      <h2>Page not found</h2>
      <p className="meta">This page doesn't exist.</p>
      <a className="btn" href="/">See available homes</a>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="band" style={{ textAlign: "center", paddingBlock: 80 }}>
      <h2>This page didn't load</h2>
      <p className="meta">Something went wrong. Try again in a moment.</p>
      <button
        className="btn"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </button>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Outfit:wght@600;800&family=Inter:wght@400;500;600&display=swap" },
      { rel: "stylesheet", href: siteCss },
      { rel: "icon", href: FAVICON },
    ],
  }),
  shellComponent: RootShell,
  component: () => (
    <Shell>
      <Outlet />
    </Shell>
  ),
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="sv">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
