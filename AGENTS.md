# Phenoplot Agent Notes

- **Primary workflow**: open `index.html` in any modern browser; no build tooling required.
- **Defaults**: species field prefilled with `Pyrostegia venusta`; Solstice color scale is the only palette.
- **Maps**: custom Web Mercator renderer streams OpenStreetMap tiles (no Leaflet dependency). Drag to pan, scroll to zoom, tap/click a point to open the observation on iNaturalist in a new tab.
- **Limits**: 2 000 observations per phenophase by default; enable the “high-volume” checkbox to raise to 10 000 (expect slower loads).
- **Autocomplete**: species and place fields hit iNaturalist’s public autocomplete endpoints after 2+ characters with a short debounce.
