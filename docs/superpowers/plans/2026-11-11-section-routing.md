# Section routing implementation

Goal: Give every existing class menu a shareable URL on Cloudflare and its Vercel gateway.

Design: Keep `/` for Dashboard and use `/tasks`, `/modules`, `/schedule`, `/lecturers`, `/cover`, `/skem`, `/skem-monitor`, `/profile`, `/admin` for existing menus. Resolve only known sections on the server, authenticate every entry, restrict `/admin` to admins, and return 404 for unknown sections. Keep the existing application mounted when navigating with browser history so SKEM drafts survive menu changes. Preserve an allowlisted destination through login and mandatory password changes. No new dependencies or database changes.

Alternatives: Hash URLs would not provide the requested paths. Remounting the application through full-page navigation would discard SKEM drafts. Use server entry routes plus native browser history instead.

- [x] Add failing tests for route resolution and safe authentication destinations, then implement the shared route map.
- [x] Add authenticated section entry pages and synchronize menu navigation and browser Back/Forward.
- [x] Preserve destinations through login, required password change, and expired sessions.
- [x] Document URLs; run the full unit suite, TypeScript, production build, and browser routing checks.
- [x] Deploy to the existing Cloudflare Worker and verify live URLs.

Deployment: explicitly approved by the user, published on 11 November 2026. Cloudflare version `99827c58-1a37-48e0-a6b3-46f7417bfba6`. All 10 menu entry URLs verified on both Cloudflare and Vercel: unauthenticated requests return 307 to login with their destination preserved; login returns 200 and unknown sections return 404. Private no-store headers verified. Live browser opening `/skem` also lands on `/login?next=%2Fskem` as intended.

Review focus: unknown paths, unsafe redirect targets, non-admin direct access, expired sessions, direct SKEM initialization, and draft preservation during history navigation. Work in the supplied workspace to retain the user's existing uncommitted application changes; do not commit unrelated work.
