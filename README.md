# Phenoplot

Minimal single-page app that hits the public iNaturalist API, gathers observations for
a species (optionally restricted to a place), and renders three quick maps: all
observations, observations with flowers, and observations with fruits. Points are colored
by day-of-year on one of three circular palettes so December blends back into January.

> 🔧 **Svelte rebuild in progress**  
> The `svelte-app/` directory now contains a Vite + Svelte scaffold for the next-generation
> single-taxon explorer (Flowering → Fruiting → Any) along with shared constants/copy and
> ready-to-run scripts (`dev`, `lint`, `test`, `build`, `preview`).

## Run it

Just open `index.html` in any modern browser. For local testing you can also start a tiny
static server (e.g. `python -m http.server`) and navigate to `http://localhost:8000`.

## Controls

- **Species** – scientific name as recognized by iNaturalist (required).
- **place_id** – optional numeric filter to keep results within a region.
- **Max observations** – cap the number of records fetched per panel (50–2000).
- **Circular color scale** – choose between `HSV`, `Twilight`, or `Twilight (offset)` to
  emphasize different transitions across the year.

Each panel uses the same longitude/latitude bounds so spatial patterns are easy to
compare. Hovering is intentionally omitted to keep the tool lightweight; use it for quick
visual checks before diving into heavier analyses.
