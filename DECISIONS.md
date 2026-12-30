## ADR-001 | 2026-12-29 | Serve the web app directly with Deno

Use one Deno process to serve the built web app. Keep the browser origin
stable across upgrades so existing local storage remains available. The
standalone installer applies only to checkouts without an app manifest.
