# Phenoplot Hackathon Roadmap (Vite + Svelte)

Target: ship a production-ready static build for a single-taxon explorer to GitHub Pages in ~1 day.

## 0. Prep (≤30 min)
- Lock scope: single-taxon (not species) explorer with panels ordered Flowering → Fruiting → Any, palette selector, inline popovers, and curation links to iNaturalist identify searches (e.g., `https://www.inaturalist.org/observations/identify?taxon_id=58935&without_term_id=12&place_id=any`).
- Scaffold a Vite + Svelte project; migrate shared assets (styles, copy, palette definitions, API endpoints).
- Set up scripts: `dev`, `lint`, `test`, `build`, `preview`.

## 1. UI & Component Scaffold (2–3 h)
- Build Svelte components:
  - `Controls` (taxon input + random angiosperm button, place input, phenophase toggles, palette selector, max limits, curation links slot).
  - `StatusBar` showing fetch status + current view summary.
  - `Legend` (horizontal) and reusable `Panel` (map canvas + vertical legend + counts) arranged Flowering/Fruiting/Any.
- Port CSS to component/global layers; validate responsive layout parity with the current static site.

## 2. State & Data Layer (2 h)
- Create a central Svelte store (filters, palette, loading state, datasets, selection).
- Implement data services for observations, taxa autocomplete, place autocomplete, random angiosperm picker (with caching & abort support).
- Wire form submission to dispatch store updates: clear panels immediately, update summary, trigger parallel fetches.

## 3. Map & Visualization (2 h)
- Wrap `SimpleOSMMap` (or migrate to `maplibre-gl`) as a Svelte component accepting props for points, bounds, palette.
- Recreate vertical legends as SVG/canvas components fed by shared palette definitions.
- Port popover logic into Svelte state (selected point) with accessible keyboard/focus behavior and curated link to each observation.

## 4. Polish, Footer & QA (1 h)
- Add optimistic UI cues (disabled controls, per-panel loading text), validation messages, and curation link buttons pointing to iNaturalist identify pages for “missing flower/fruit” review.
- Add footer copy (project credits, data disclaimers) plus a GitHub source link.
- Run desktop/mobile QA passes for filters, palette switching, random taxon button, popovers, and curation links; add lightweight Vitest smoke tests for stores/services if time permits.

## 5. Ship (≤1 h)
- Configure `vite.config.js` (Svelte plugin, static base path) and ensure `npm run build` emits a static bundle suitable for GitHub Pages.
- Add GitHub Actions workflow: install deps, lint/test, build, deploy `/dist` to `gh-pages`.
- Update README with deploy badge, production URL, quickstart steps, and hackathon summary.
