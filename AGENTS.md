# Phenoplot Agent Notes

- **Primary workflow**: open `index.html` in any modern browser; no build tooling required.
- **Defaults**: no species is selected automatically; tap the numbered examples (1=Pyrostegia venusta, 2=Ceiba speciosa, 3=Jacaranda mimosifolia) or use autocomplete suggestions. Twilight color scale is the only palette.
- **Maps**: render OpenStreetMap tiles. Drag to pan, scroll to zoom, tap/click a point to open a small panel about the observation, click it to go the observation on iNaturalist in a new tab.
- **Panels**: flowering and fruiting maps stay visible so comparisons remain side-by-side.
- **Limits**: input clamps each panel between 50 and 2 000 observations; expect slower loads near the cap.
- **Autocomplete**: species and place fields hit iNaturalist’s public autocomplete endpoints after 2+ characters with a short debounce.
- **Identify link**: once a species is selected we query the count of observations missing phenology (`without_term_id=12`) and surface a shortcut to the corresponding Identify search on iNaturalist.
- **Sharing**: the current filters (species, IDs, place, caps) are encoded into the URL query string automatically so links stay reproducible.
- **Languages**: English, Deutsch, Português, Español, and Français are available; the browser picks automatically but the header switcher can override.
