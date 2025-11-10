# Phenoplot (Svelte + Vite)

This folder hosts the upcoming single-taxon Phenoplot explorer, built with Vite and Svelte and destined for a static GitHub Pages deploy.

## Scope lock (Prep ✅)

- Focus on a single taxon at a time.
- Three map panels rendered in this order: Flowering → Fruiting → Any.
- Palette selector, inline point popovers, and curation links to iNaturalist Identify (e.g. `https://www.inaturalist.org/observations/identify?taxon_id=58935&without_term_id=12&place_id=any`) to help fix untagged flowering/fruiting records.
- Final artifact: static bundle deployable to GitHub Pages.

## Scripts

```bash
npm run dev      # local dev server
npm run lint     # svelte-check over the project
npm run test     # vitest (headless)
npm run build    # static production build
npm run preview  # preview the production build locally
```

> Requires Node 18.17+ (per `package.json` engines) for tooling like Vite, svelte-check, and Vitest. A `.nvmrc` is provided at the repo root (`20.19.5`) so you can run `nvm use` to grab a compatible runtime quickly.

## Next up

Port shared assets (styles, palette definitions, fetch helpers) from the current vanilla build into `src/lib/`, then start wiring the controls, map components, and curation links.
