# Phenoplot

Tiny single-page map that hits the public iNaturalist observations API, pulls two
side-by-side panels (flowering / fruiting), and colors each point by day-of-year on a
single twilight-inspired circular palette.

![Overview of the page for Jacaranda mimosifolia](image.png)

## Run it

Open `index.html` in any modern browser. No build step, servers, or dependencies are
required, and the UI layer is built with Bootstrap 5 plus a lightweight custom stylesheet.

## Controls

- **Species** – scientific name as recognized by iNaturalist (required). Use the numbered
  examples (1 = Pyrostegia venusta, 2 = Ceiba speciosa, 3 = Jacaranda mimosifolia) or type a name
  and pick a suggestion; every state is encoded in the URL so you can share links directly.
- **Place** – optional name or numeric `place_id`.
- **Max observations** – clamp between 50 and 2 000 for each panel.
- **Missing phenology summary** – once a species is selected we show how many observations lack
  phenophase metadata and link directly to the corresponding Identify view on iNaturalist.

## Localization

The interface is available in English, Deutsch, Português, Español, and Français. By default the
browser locale is used, and you can override it via the language selector in the header.

Each panel reuses matching map bounds so spatial patterns are easy to compare. Click any
point to inspect the corresponding observation on iNaturalist in a new tab. Flowering and
fruiting panels remain visible for easier comparisons, and the Identify link keeps track of
records missing phenology annotations.

## License

This project is licensed under the BSD 3-Clause License. See `LICENSE` for details.
