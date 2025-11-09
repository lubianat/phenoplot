'use strict';

const API_URL = 'https://api.inaturalist.org/v1/observations';
const TAXA_AUTOCOMPLETE_URL = 'https://api.inaturalist.org/v1/taxa/autocomplete';
const PLACES_AUTOCOMPLETE_URL = 'https://api.inaturalist.org/v1/places/autocomplete';
const PER_PAGE = 200;
const BASE_YEAR = 2004;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_RESULTS_LIMIT = 2000;
const EXTENDED_MAX_RESULTS_LIMIT = 10000;
const MIN_RESULTS_LIMIT = 50;
const AUTOCOMPLETE_DELAY = 250;
const AUTOCOMPLETE_MIN_CHARS = 2;
const DEFAULT_MAP_VIEW = { center: [0, 0], zoom: 2 };
const MAX_PARALLEL_PAGE_REQUESTS = 3;
const PHENOLOGY_TERM_ID = '12';
const PHENOLOGY_TERM_VALUES = {
  flowering: '13',
  fruiting: '14',
};
const BASE_QUERY = {
  taxon_id: '47125',
  verifiable: 'any',
  quality_grade: 'any',
  include: 'taxon',
};

const CATEGORY_CONFIG = [
  {
    key: 'all',
    label: 'All observations',
    phenology: null,
    mapId: 'map-all',
    countId: 'count-all',
    progressId: 'progress-all',
  },
  {
    key: 'flowering',
    label: 'Flowering',
    phenology: 'flowering',
    mapId: 'map-flowering',
    countId: 'count-flowering',
    progressId: 'progress-flowering',
  },
  {
    key: 'fruiting',
    label: 'Fruiting',
    phenology: 'fruiting',
    mapId: 'map-fruiting',
    countId: 'count-fruiting',
    progressId: 'progress-fruiting',
  },
];

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const TWILIGHT_STOPS = [
  { t: 0, color: '#0d1b2a' },
  { t: 0.2, color: '#3a0ca3' },
  { t: 0.4, color: '#c9184a' },
  { t: 0.6, color: '#ffb703' },
  { t: 0.8, color: '#06d6a0' },
  { t: 1, color: '#0d1b2a' },
];

const SOLSTICE_STOPS = [
  { t: 0, color: '#f97316' }, // Jan - warm orange
  { t: 0.12, color: '#f59e0b' }, // Feb - amber
  { t: 0.24, color: '#fde047' }, // Mar/Apr - bright yellow
  { t: 0.36, color: '#a3e635' }, // May - chartreuse pivot
  { t: 0.5, color: '#22c55e' }, // Jun - fresh green (midpoint)
  { t: 0.62, color: '#0ea5e9' }, // Jul - sky blue
  { t: 0.74, color: '#2563eb' }, // Aug - indigo
  { t: 0.86, color: '#7c3aed' }, // Sep - violet
  { t: 0.94, color: '#db2777' }, // Oct/Nov - magenta/red
  { t: 1, color: '#f97316' }, // Dec - loop back to orange
];

const COLOR_PALETTES = [
  { key: 'solstice', label: 'Solstice · circular', type: 'circular', stops: SOLSTICE_STOPS },
  { key: 'twilight', label: 'Twilight · circular', type: 'circular', stops: TWILIGHT_STOPS },
];

const DEFAULT_PALETTE_KEY = 'solstice';
let currentPaletteKey = DEFAULT_PALETTE_KEY;

const mapStore = new Map();

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('controls');
  const speciesInput = document.getElementById('species');
  const speciesOptions = document.getElementById('species-options');
  const placeInput = document.getElementById('place-input');
  const placeIdField = document.getElementById('place-id');
  const placeOptions = document.getElementById('place-options');
  const maxResultsField = document.getElementById('max-results');
  const speciesIdField = document.getElementById('species-id');
  const submitButton = form.querySelector('button[type="submit"]');
  const limitOverrideInput = document.getElementById('limit-override');
  const phenophaseInputs = Array.from(document.querySelectorAll('input[name="phenophase"]'));
  const paletteSelect = document.getElementById('palette-select');

  setupPaletteSelect(paletteSelect);
  populateMonthTicks();
  refreshColorArtifacts();

  setupAutocomplete({
    input: speciesInput,
    datalist: speciesOptions,
    fetchSuggestions: (query, signal) => fetchTaxaSuggestions(query, signal),
    onMatch: (match) => {
      if (!speciesIdField) return;
      speciesIdField.value = match?.meta?.id ? String(match.meta.id) : '';
    },
  });

  setupAutocomplete({
    input: placeInput,
    datalist: placeOptions,
    fetchSuggestions: (query, signal) => fetchPlaceSuggestions(query, signal),
    onMatch: (match) => {
      placeIdField.value = match?.meta?.id ? String(match.meta.id) : '';
    },
  });

  if (limitOverrideInput) {
    const syncLimitAttribute = () => {
      const limit = limitOverrideInput.checked ? EXTENDED_MAX_RESULTS_LIMIT : MAX_RESULTS_LIMIT;
      maxResultsField.max = String(limit);
    };
    limitOverrideInput.addEventListener('change', syncLimitAttribute);
    syncLimitAttribute();
  }

  phenophaseInputs.forEach((input) => {
    input.addEventListener('change', (event) => {
      const selectedKeys = getActiveCategoryKeys();
      if (!selectedKeys.length) {
        event.target.checked = true;
        return;
      }
      syncPanelVisibility(selectedKeys);
    });
  });

  syncPanelVisibility(getActiveCategoryKeys());

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const species = speciesInput.value.trim();
    if (!species) {
      setStatus('Enter a species name to continue.', true);
      return;
    }

    const activeCategories = getActiveCategories();
    if (!activeCategories.length) {
      setStatus('Select at least one phenophase to continue.', true);
      return;
    }

    const speciesId = speciesIdField?.value.trim();
    const placeId = resolvePlaceId(placeIdField.value, placeInput.value);
    const requestedMax = Number(maxResultsField.value) || 800;
    const limitOverrideEnabled = Boolean(limitOverrideInput?.checked);
    if (!limitOverrideEnabled && requestedMax > MAX_RESULTS_LIMIT) {
      setStatus('Enable high-volume mode to request more than 2,000 observations per panel.', true);
      return;
    }
    const limitCeiling = limitOverrideEnabled ? EXTENDED_MAX_RESULTS_LIMIT : MAX_RESULTS_LIMIT;
    const maxResults = clamp(requestedMax, MIN_RESULTS_LIMIT, limitCeiling);
    maxResultsField.value = maxResults;
    submitButton.disabled = true;
    setStatus('Fetching observations...');
    const started = performance.now();
    activeCategories.forEach((category) => {
      updateCount(category.countId, null);
      setPanelProgress(category.progressId, 'Starting...');
    });

    try {
      const datasets = await Promise.all(
        activeCategories.map(async (category) => {
          const observations = await fetchObservations({
            species,
            speciesId,
            placeId,
            phenology: category.phenology,
            maxResults,
            onProgress: (progress) => {
              setPanelProgress(category.progressId, formatProgressMessage(progress));
            },
          });
          return {
            category,
            points: toPoints(observations),
          };
        })
      );

      const totalPoints = datasets.reduce((sum, dataset) => sum + dataset.points.length, 0);

      if (!totalPoints) {
        datasets.forEach(({ category }) => {
          clearMap(category.mapId);
          updateCount(category.countId, 0);
          setPanelProgress(category.progressId, 'No mapped observations.');
        });
        setStatus('No mappable observations were returned for those filters.', true);
        return;
      }

      datasets.forEach(({ category, points }) => {
        if (!points.length) {
          clearMap(category.mapId);
          updateCount(category.countId, 0);
          setPanelProgress(category.progressId, 'No mapped observations.');
          return;
        }
        const bounds = computeBounds(points);
        renderMapPoints({ mapId: category.mapId, points, bounds });
        updateCount(category.countId, points.length);
        setPanelProgress(category.progressId, '');
      });

      const duration = ((performance.now() - started) / 1000).toFixed(1);
      setStatus(`Loaded ${totalPoints} observations in ${duration}s (max ${maxResults} per phenophase).`);
    } catch (error) {
      console.error(error);
      setStatus(error.message || 'Something went wrong while contacting iNaturalist.', true);
      activeCategories.forEach((category) => {
        setPanelProgress(category.progressId, 'Failed to load.');
      });
    } finally {
      submitButton.disabled = false;
    }
  });
});

function setStatus(message, isError = false) {
  const statusEl = document.getElementById('status');
  statusEl.textContent = message;
  statusEl.style.color = isError ? '#b91c1c' : 'var(--muted)';
}

async function fetchObservations({ species, speciesId, placeId, phenology, maxResults, onProgress }) {
  const cappedMax = clamp(Math.floor(maxResults), 1, EXTENDED_MAX_RESULTS_LIMIT);
  const baseParams = new URLSearchParams({
    per_page: PER_PAGE.toString(),
    order: 'desc',
    order_by: 'observed_on',
    fields: 'id,geojson,observed_on_details,observed_on,user,photos',
  });

  Object.entries(BASE_QUERY).forEach(([key, value]) => {
    if (value != null && value !== '') baseParams.set(key, value);
  });

  if (speciesId) {
    baseParams.set('taxon_id', speciesId);
  }
  if (species) {
    baseParams.set('taxon_name', species);
  }

  if (placeId) baseParams.set('place_id', placeId);

  if (phenology && PHENOLOGY_TERM_VALUES[phenology]) {
    baseParams.set('term_id', PHENOLOGY_TERM_ID);
    baseParams.set('term_value_id', PHENOLOGY_TERM_VALUES[phenology]);
  } else {
    baseParams.delete('term_id');
    baseParams.delete('term_value_id');
  }

  const theoreticalMaxPages = Math.max(1, Math.ceil(cappedMax / PER_PAGE));

  const fetchPage = async (page) => {
    const params = new URLSearchParams(baseParams);
    params.set('page', page.toString());
    const response = await fetch(`${API_URL}?${params.toString()}`);
    if (!response.ok) {
      throw new Error(`iNaturalist request failed (${response.status})`);
    }
    return response.json();
  };

  const pageResults = [];
  const firstPayload = await fetchPage(1);
  pageResults[1] = firstPayload.results || [];
  let fetchedCount = pageResults[1].length;
  const totalResultsMeta =
    typeof firstPayload.total_results === 'number' ? firstPayload.total_results : null;
  const totalExpected = totalResultsMeta
    ? Math.min(totalResultsMeta, cappedMax)
    : cappedMax;
  const totalPagesEstimate = totalResultsMeta
    ? Math.min(Math.ceil(totalExpected / PER_PAGE), theoreticalMaxPages)
    : null;

  onProgress?.({
    page: 1,
    totalPages: totalPagesEstimate,
    fetched: fetchedCount,
    totalExpected,
  });

  if (fetchedCount >= cappedMax || pageResults[1].length < PER_PAGE) {
    return pageResults[1].slice(0, cappedMax);
  }

  let nextPage = 2;
  let stop = false;
  const pageLimit = totalPagesEstimate ?? theoreticalMaxPages;
  const remainingPages = Math.max(0, pageLimit - 1);
  const workerCount =
    remainingPages === 0 ? 0 : Math.min(MAX_PARALLEL_PAGE_REQUESTS, remainingPages);

  async function worker() {
    while (!stop && nextPage <= pageLimit) {
      const currentPage = nextPage;
      nextPage += 1;
      const payload = await fetchPage(currentPage);
      const batch = payload.results || [];
      pageResults[currentPage] = batch;
      fetchedCount = Math.min(fetchedCount + batch.length, cappedMax);
      onProgress?.({
        page: Math.min(currentPage, pageLimit),
        totalPages: totalPagesEstimate,
        fetched: fetchedCount,
        totalExpected,
      });

      const isLastBatch =
        batch.length < PER_PAGE || fetchedCount >= cappedMax || currentPage >= pageLimit;
      if (isLastBatch) {
        stop = true;
      }
    }
  }

  if (workerCount > 0) {
    const workers = Array.from({ length: workerCount }, () => worker());
    await Promise.all(workers);
  }

  const combined = [];
  for (let page = 1; page <= pageLimit; page += 1) {
    const batch = pageResults[page];
    if (!batch || !batch.length) {
      if (page > 1) break;
      continue;
    }
    combined.push(...batch);
    if (combined.length >= cappedMax) {
      break;
    }
  }

  return combined.slice(0, cappedMax);
}

function toPoints(observations) {
  const points = [];

  observations.forEach((obs) => {
    const id = obs?.id;
    const coords = obs?.geojson?.coordinates;
    if (!Array.isArray(coords) || coords.length !== 2) return;
    const [lon, lat] = coords;

    const details = obs?.observed_on_details || {};
    const month = details.month;
    const day = details.day;
    if (!month || !day) return;

    const doy = dayOfYear(month, day);
    if (!doy) return;

    if (!id) return;

    const observerName = getObserverLabel(obs?.user);
    const photoUrl = getPrimaryPhotoUrl(obs?.photos);
    const fullDateLabel = formatFullDate(details, obs?.observed_on);
    const url = buildObservationUrl(id);

    points.push({
      id,
      lat,
      lon,
      doy,
      observerName,
      fullDateLabel,
      photoUrl,
      url,
    });
  });

  return points;
}

function dayOfYear(month, day) {
  const date = Date.UTC(BASE_YEAR, month - 1, day);
  if (Number.isNaN(date)) return null;
  const start = Date.UTC(BASE_YEAR, 0, 0);
  return Math.round((date - start) / MS_PER_DAY);
}

function labelForDayOfYear(doy) {
  if (!Number.isFinite(doy)) return 'Unknown date';
  const base = Date.UTC(BASE_YEAR, 0, 0);
  const millis = base + doy * MS_PER_DAY;
  const date = new Date(millis);
  const monthIdx = date.getUTCMonth();
  const day = date.getUTCDate();
  const monthLabel = MONTH_LABELS[monthIdx] ?? '???';
  return `${monthLabel} ${day}`;
}

function formatFullDate(details, fallback) {
  const year = details?.year;
  const month = details?.month;
  const day = details?.day;
  if (year && month && day) {
    const monthName = MONTH_NAMES[month - 1] || MONTH_LABELS[month - 1] || 'Month';
    return `${monthName} ${day}, ${year}`;
  }
  if (typeof fallback === 'string' && fallback.trim()) {
    return fallback;
  }
  return 'Date unavailable';
}

function getObserverLabel(user) {
  if (!user) return 'Unknown observer';
  if (typeof user.name === 'string' && user.name.trim()) return user.name.trim();
  if (typeof user.login === 'string' && user.login.trim()) return `@${user.login.trim()}`;
  return 'Unknown observer';
}

function getPrimaryPhotoUrl(photos) {
  if (!Array.isArray(photos) || !photos.length) return null;
  const photo = photos.find((item) => item?.url) || photos[0];
  const url = photo?.url;
  if (!url) return null;
  return url.replace('square', 'medium');
}

function buildObservationUrl(id) {
  if (!id) return null;
  return `https://www.inaturalist.org/observations/${id}`;
}

function computeBounds(points) {
  if (!points.length) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  points.forEach((point) => {
    minLat = Math.min(minLat, point.lat);
    maxLat = Math.max(maxLat, point.lat);
    minLon = Math.min(minLon, point.lon);
    maxLon = Math.max(maxLon, point.lon);
  });

  const latSpan = Math.max(maxLat - minLat, 0.01);
  const lonSpan = Math.max(maxLon - minLon, 0.01);
  const latPad = Math.max(latSpan * 0.1, 0.2);
  const lonPad = Math.max(lonSpan * 0.1, 0.2);

  return {
    minLat: minLat - latPad,
    maxLat: maxLat + latPad,
    minLon: minLon - lonPad,
    maxLon: maxLon + lonPad,
  };
}

function renderMapPoints({ mapId, points, bounds }) {
  const map = ensureMap(mapId);
  map.setPoints(points);
  if (bounds) {
    map.fitBounds(bounds);
  } else {
    map.resetView();
  }
}

function clearMap(mapId) {
  const map = ensureMap(mapId);
  map.clear();
  map.resetView();
}

function ensureMap(mapId) {
  if (mapStore.has(mapId)) return mapStore.get(mapId);
  const container = document.getElementById(mapId);
  if (!container) {
    throw new Error(`Map container "${mapId}" was not found in the DOM.`);
  }
  const map = new SimpleOSMMap(container);
  mapStore.set(mapId, map);
  return map;
}

function updateCount(id, count) {
  const el = document.getElementById(id);
  if (!el) return;
  if (count == null) {
    el.textContent = '—';
    return;
  }
  const safe = Math.max(0, count);
  const label = safe === 1 ? 'pt' : 'pts';
  el.textContent = `${safe.toLocaleString()} ${label}`;
}

function setPanelProgress(progressId, message) {
  if (!progressId) return;
  const el = document.getElementById(progressId);
  if (!el) return;
  el.textContent = message || '';
}

function formatProgressMessage({ page, totalPages, fetched, totalExpected }) {
  const safePage = Math.max(1, page || 1);
  const normalizedTotalPages = totalPages && totalPages > 0 ? totalPages : null;
  const pageText = normalizedTotalPages
    ? `Page ${Math.min(safePage, normalizedTotalPages)}/${normalizedTotalPages}`
    : `Page ${safePage}`;
  const safeFetched = Math.max(0, fetched || 0);
  const expected = totalExpected && totalExpected > 0 ? totalExpected : null;
  const countText = expected
    ? `${safeFetched.toLocaleString()}/${expected.toLocaleString()} obs`
    : `${safeFetched.toLocaleString()} obs`;
  return `${pageText} | ${countText}`;
}

function getColorFn() {
  const palette = getCurrentPalette();
  return (doy) => {
    if (!Number.isFinite(doy)) return '#000';
    const normalized = clamp((doy - 1) / 365, 0, 1);
    return gradientColor(palette.stops, normalized);
  };
}

function getCurrentPalette() {
  return COLOR_PALETTES.find((palette) => palette.key === currentPaletteKey) || COLOR_PALETTES[0];
}

function drawLegend() {
  const canvas = document.getElementById('legend-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  const colorFn = getColorFn();
  const leftPad = 40;
  const rightPad = 40;
  const barY = 20;
  const barHeight = 26;
  const barWidth = width - leftPad - rightPad;

  for (let x = 0; x < barWidth; x += 1) {
    const fraction = x / barWidth;
    const doy = Math.round(fraction * 365) + 1;
    ctx.fillStyle = colorFn(doy);
    ctx.fillRect(leftPad + x, barY, 1, barHeight);
  }

  ctx.strokeStyle = '#0f172a';
  ctx.strokeRect(leftPad, barY, barWidth, barHeight);

  const months = MONTH_LABELS;
  ctx.fillStyle = '#0f172a';
  ctx.font = '12px Inter, system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  months.forEach((month, idx) => {
    const fraction = idx / 12;
    const x = leftPad + fraction * barWidth;
    ctx.beginPath();
    ctx.moveTo(x, barY + barHeight);
    ctx.lineTo(x, barY + barHeight + 8);
    ctx.stroke();
    ctx.fillText(month, x, barY + barHeight + 10);
  });
}

function drawMiniLegends() {
  const canvases = document.querySelectorAll('.map-legend__canvas');
  canvases.forEach((canvas) => drawVerticalLegend(canvas));
}

function populateMonthTicks() {
  const containers = document.querySelectorAll('[data-month-ticks]');
  const divisor = Math.max(MONTH_LABELS.length - 1, 1);
  containers.forEach((container) => {
    if (container.dataset.populated === 'true') return;
    container.dataset.populated = 'true';
    MONTH_LABELS.forEach((month, idx) => {
      const span = document.createElement('span');
      span.textContent = month;
      span.style.setProperty('--pos', (idx / divisor).toString());
      if (idx === 0) span.dataset.edge = 'top';
      else if (idx === MONTH_LABELS.length - 1) span.dataset.edge = 'bottom';
      container.appendChild(span);
    });
  });
}

function drawVerticalLegend(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  const colorFn = getColorFn();
  const span = Math.max(height - 1, 1);
  for (let y = 0; y < height; y += 1) {
    const fraction = 1 - y / span;
    const doy = Math.round(fraction * 365) + 1;
    ctx.fillStyle = colorFn(doy);
    ctx.fillRect(0, y, width, 1);
  }
  ctx.strokeStyle = '#0f172a';
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
}

function setupPaletteSelect(selectEl) {
  if (!selectEl) return;
  selectEl.innerHTML = '';
  COLOR_PALETTES.forEach((palette) => {
    const option = document.createElement('option');
    option.value = palette.key;
    option.textContent = palette.label;
    selectEl.appendChild(option);
  });
  selectEl.value = currentPaletteKey;
  selectEl.addEventListener('change', (event) => {
    const nextKey = event.target.value;
    if (!nextKey || nextKey === currentPaletteKey) return;
    currentPaletteKey = nextKey;
    refreshColorArtifacts();
  });
}

function refreshColorArtifacts() {
  drawLegend();
  drawMiniLegends();
  mapStore.forEach((map) => {
    map.renderMarkers();
  });
}

function gradientColor(stops, t) {
  if (!stops.length) return '#000';
  const normalized = ((t % 1) + 1) % 1;

  for (let i = 0; i < stops.length - 1; i += 1) {
    const start = stops[i];
    const end = stops[i + 1];
    if (normalized >= start.t && normalized <= end.t) {
      const span = end.t - start.t || 1;
      const localT = (normalized - start.t) / span;
      return mixColors(start.color, end.color, localT);
    }
  }

  return stops[stops.length - 1].color;
}

function mixColors(a, b, t) {
  const start = hexToRgb(a);
  const end = hexToRgb(b);
  const r = Math.round(start.r + (end.r - start.r) * t);
  const g = Math.round(start.g + (end.g - start.g) * t);
  const bl = Math.round(start.b + (end.b - start.b) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean, 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  };
}

function getActiveCategories() {
  const activeKeys = new Set(getActiveCategoryKeys());
  return CATEGORY_CONFIG.filter((category) => activeKeys.has(category.key));
}

function getActiveCategoryKeys() {
  return Array.from(document.querySelectorAll('input[name=\"phenophase\"]:checked')).map((input) => input.value);
}

function syncPanelVisibility(activeKeys) {
  const activeSet = new Set(activeKeys);
  CATEGORY_CONFIG.forEach((category) => {
    const panel = document.querySelector(`.panel[data-category=\"${category.key}\"]`);
    if (!panel) return;
    const isActive = activeSet.has(category.key);
    panel.dataset.hidden = String(!isActive);
    if (isActive && mapStore.has(category.mapId)) {
      requestAnimationFrame(() => {
        const instance = mapStore.get(category.mapId);
        instance.map.invalidateSize();
      });
    }
  });
}

function resolvePlaceId(hiddenId, typedValue) {
  if (hiddenId) return hiddenId.trim();
  const candidate = typedValue?.trim();
  if (candidate && /^\d+$/.test(candidate)) return candidate;
  return '';
}

function clamp(value, min, max) {
  const number = Number.isFinite(value) ? value : min;
  return Math.min(Math.max(number, min), max);
}

class SimpleOSMMap {
  constructor(container) {
    this.container = container;
    this.tileSize = 256;
    this.minZoom = 1;
    this.maxZoom = 13;
    this.center = {
      lat: DEFAULT_MAP_VIEW.center[0],
      lon: DEFAULT_MAP_VIEW.center[1],
    };
    this.zoom = DEFAULT_MAP_VIEW.zoom;
    this.points = [];
    this.hitPoints = [];
    this.hoverPoint = null;
    this.selectedPointId = null;
    this.tileElements = new Map();
    this.state = null;

    this.tileLayer = document.createElement('div');
    this.tileLayer.className = 'tile-layer';
    this.container.appendChild(this.tileLayer);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'marker-layer';
    this.container.appendChild(this.canvas);

    this.tooltip = document.createElement('div');
    this.tooltip.className = 'map-tooltip';
    this.tooltip.dataset.visible = 'false';
    this.container.appendChild(this.tooltip);

    this.popover = document.createElement('a');
    this.popover.className = 'map-popover';
    this.popover.target = '_blank';
    this.popover.rel = 'noopener noreferrer';
    this.popover.dataset.visible = 'false';
    this.popover.tabIndex = -1;
    this.popoverThumb = document.createElement('img');
    this.popoverThumb.className = 'map-popover__thumb';
    this.popoverThumb.alt = '';
    this.popoverInfo = document.createElement('div');
    this.popoverInfo.className = 'map-popover__info';
    this.popoverObserver = document.createElement('div');
    this.popoverObserver.className = 'map-popover__observer';
    this.popoverDate = document.createElement('div');
    this.popoverDate.className = 'map-popover__date';
    this.popoverInfo.append(this.popoverObserver, this.popoverDate);
    this.popover.append(this.popoverThumb, this.popoverInfo);
    this.popover.addEventListener('pointerdown', (event) => event.stopPropagation());
    this.container.appendChild(this.popover);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.render());
      this.resizeObserver.observe(this.container);
    } else if (typeof window !== 'undefined' && window.addEventListener) {
      this.resizeHandler = () => this.render();
      window.addEventListener('resize', this.resizeHandler);
    }

    this.initInteractions();
    this.render();
  }

  initInteractions() {
    let pointerId = null;
    let dragStart = null;
    let centerPxStart = null;
    let pointerMoved = false;

    this.container.addEventListener('pointerdown', (event) => {
      pointerId = event.pointerId;
      dragStart = { x: event.clientX, y: event.clientY };
      centerPxStart = projectPoint(this.center.lat, this.center.lon, this.zoom);
      this.container.setPointerCapture(pointerId);
      this.container.classList.add('is-panning');
      this.clearHover();
      pointerMoved = false;
    });

    this.container.addEventListener('pointermove', (event) => {
      if (pointerId === null || event.pointerId !== pointerId || !dragStart) return;
      const dx = event.clientX - dragStart.x;
      const dy = event.clientY - dragStart.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) pointerMoved = true;
      const newCenterPx = {
        x: centerPxStart.x - dx,
        y: centerPxStart.y - dy,
      };
      this.center = normalizeCenter(unprojectPoint(newCenterPx.x, newCenterPx.y, this.zoom));
      this.render();
    });

    const stopDrag = (event) => {
      if (event.pointerId !== pointerId) return;
      const wasPanning = pointerId !== null;
      pointerId = null;
      dragStart = null;
      centerPxStart = null;
      this.container.classList.remove('is-panning');
      try {
        this.container.releasePointerCapture(event.pointerId);
      } catch (error) {
        /* ignore */
      }
      if (!pointerMoved && wasPanning) {
        this.handleTap(event);
      }
    };

    ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => {
      this.container.addEventListener(type, stopDrag);
    });

    this.container.addEventListener('pointermove', (event) => {
      if (pointerId !== null) return;
      this.handleHover(event);
    });

    this.container.addEventListener('pointerout', () => {
      if (pointerId === null) this.clearHover();
    });

    this.container.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const delta = Math.sign(event.deltaY);
        const nextZoom = clamp(this.zoom - delta, this.minZoom, this.maxZoom);
        if (nextZoom === this.zoom) return;
        const rect = this.container.getBoundingClientRect();
        const offsetX = event.clientX - rect.left;
        const offsetY = event.clientY - rect.top;
        const state = this.state || this.computeState();
        const focusPoint = {
          x: state.originX + offsetX,
          y: state.originY + offsetY,
        };
        const focusLatLng = unprojectPoint(focusPoint.x, focusPoint.y, this.zoom);
        this.zoom = nextZoom;
        const focusPxNew = projectPoint(focusLatLng.lat, focusLatLng.lon, this.zoom);
        const newOriginX = focusPxNew.x - offsetX;
        const newOriginY = focusPxNew.y - offsetY;
        const newCenterPx = {
          x: newOriginX + state.width / 2,
          y: newOriginY + state.height / 2,
        };
        this.center = normalizeCenter(unprojectPoint(newCenterPx.x, newCenterPx.y, this.zoom));
        this.render();
      },
      { passive: false }
    );
  }

  setPoints(points) {
    this.points = Array.isArray(points) ? points : [];
    this.hoverPoint = null;
    this.clearSelection();
    if (this.tooltip) this.tooltip.dataset.visible = 'false';
    this.container.classList.remove('has-hover');
    this.renderMarkers();
  }

  clear() {
    this.points = [];
    this.hoverPoint = null;
    this.clearSelection();
    if (this.tooltip) this.tooltip.dataset.visible = 'false';
    this.container.classList.remove('has-hover');
    this.renderMarkers();
  }

  resetView() {
    this.center = {
      lat: DEFAULT_MAP_VIEW.center[0],
      lon: DEFAULT_MAP_VIEW.center[1],
    };
    this.zoom = DEFAULT_MAP_VIEW.zoom;
    this.render();
  }

  setView(center, zoom = this.zoom) {
    this.center = normalizeCenter(center);
    this.zoom = clamp(Math.round(zoom), this.minZoom, this.maxZoom);
    this.render();
  }

  fitBounds(bounds, padding = 32) {
    if (!bounds) {
      this.resetView();
      return;
    }
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    const north = clampLat(bounds.maxLat);
    const south = clampLat(bounds.minLat);
    const west = bounds.minLon;
    const east = bounds.maxLon;
    let targetZoom = this.minZoom;

    for (let zoom = this.maxZoom; zoom >= this.minZoom; zoom -= 1) {
      const nw = projectPoint(north, west, zoom);
      const se = projectPoint(south, east, zoom);
      const spanX = Math.abs(se.x - nw.x);
      const spanY = Math.abs(se.y - nw.y);
      if (spanX + padding * 2 <= width && spanY + padding * 2 <= height) {
        targetZoom = zoom;
        break;
      }
    }

    const centerLat = (north + south) / 2;
    const centerLon = normalizeLon((west + east) / 2);
    this.setView({ lat: centerLat, lon: centerLon }, targetZoom);
  }

  render() {
    const state = this.computeState();
    this.state = state;
    this.updateTiles(state);
    this.renderMarkers(state);
  }

  computeState() {
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    const centerPx = projectPoint(this.center.lat, this.center.lon, this.zoom);
    const originX = centerPx.x - width / 2;
    const originY = centerPx.y - height / 2;
    return { width, height, centerPx, originX, originY };
  }

  updateTiles(state) {
    const { width, height, originX, originY } = state;
    const zoom = this.zoom;
    const tileSize = this.tileSize;
    const startX = Math.floor(originX / tileSize);
    const endX = Math.floor((originX + width) / tileSize);
    const startY = Math.floor(originY / tileSize);
    const endY = Math.floor((originY + height) / tileSize);
    const tilesToKeep = new Set();
    const maxIndex = 2 ** zoom;

    for (let tileY = startY; tileY <= endY; tileY += 1) {
      if (tileY < 0 || tileY >= maxIndex) continue;
      for (let tileX = startX; tileX <= endX; tileX += 1) {
        const wrappedX = wrapTileIndex(tileX, maxIndex);
        const key = `${zoom}:${tileX}:${tileY}`;
        tilesToKeep.add(key);
        let tile = this.tileElements.get(key);
        if (!tile) {
          tile = document.createElement('img');
          tile.className = 'osm-tile';
          tile.alt = '';
          tile.decoding = 'async';
          tile.loading = 'lazy';
          tile.src = `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${tileY}.png`;
          this.tileElements.set(key, tile);
          this.tileLayer.appendChild(tile);
        }
        const posX = Math.round(tileX * tileSize - originX);
        const posY = Math.round(tileY * tileSize - originY);
        tile.style.transform = `translate(${posX}px, ${posY}px)`;
      }
    }

    this.tileElements.forEach((tile, key) => {
      if (!tilesToKeep.has(key)) {
        tile.remove();
        this.tileElements.delete(key);
      }
    });
  }

  renderMarkers(state = this.state) {
    if (!state) return;
    this.hitPoints = [];
    const { width, height, originX, originY } = state;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const canvasWidth = Math.round(width * dpr);
    const canvasHeight = Math.round(height * dpr);
    if (this.canvas.width !== canvasWidth || this.canvas.height !== canvasHeight) {
      this.canvas.width = canvasWidth;
      this.canvas.height = canvasHeight;
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
    }
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    const colorFn = getColorFn();
    this.points.forEach((point) => {
      const projected = projectPoint(point.lat, point.lon, this.zoom);
      const x = projected.x - originX;
      const y = projected.y - originY;
      if (x < -16 || y < -16 || x > width + 16 || y > height + 16) return;
      const isHover = this.hoverPoint && this.hoverPoint.id === point.id;
      const isSelected = this.selectedPointId && this.selectedPointId === point.id;
      const radius = isHover || isSelected ? 6 : 4;
      ctx.save();
      ctx.globalAlpha = isHover || isSelected ? 1 : 0.65;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = colorFn(point.doy);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = isHover ? 1.2 : 0.7;
      ctx.strokeStyle = isHover ? 'rgba(15, 23, 42, 0.8)' : 'rgba(15, 23, 42, 0.35)';
      ctx.stroke();
      if (isSelected && !isHover) {
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.stroke();
      }
      if (isHover) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
        ctx.stroke();
      }
      ctx.restore();
      this.hitPoints.push({ x, y, id: point.id, doy: point.doy, point });
    });
    ctx.restore();
    this.positionPopover();
  }

  handleTap(event) {
    if (!this.hitPoints.length) return;
    const rect = this.container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const target = this.hoverPoint ?? this.findClosestPoint(x, y, 12);
    if (target?.id) {
      const changed = this.selectedPointId !== target.id;
      this.selectedPointId = target.id;
      this.updatePopoverFromHit(target);
      if (changed) {
        this.renderMarkers();
      } else {
        this.positionPopover();
      }
    } else if (this.selectedPointId) {
      this.clearSelection();
      this.renderMarkers();
    }
  }

  handleHover(event) {
    if (!this.hitPoints.length) return;
    const rect = this.container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const closest = this.findClosestPoint(x, y);
    if (closest) {
      const changed = !this.hoverPoint || this.hoverPoint.id !== closest.id;
      this.hoverPoint = closest;
      this.updateTooltip(closest);
      this.container.classList.add('has-hover');
      if (changed) {
        this.renderMarkers();
      }
    } else if (this.hoverPoint) {
      this.clearHover();
    }
  }

  updateTooltip(point) {
    if (!this.tooltip || !point) return;
    this.tooltip.style.left = `${point.x}px`;
    this.tooltip.style.top = `${point.y}px`;
    this.tooltip.textContent = labelForDayOfYear(point.doy);
    this.tooltip.dataset.visible = 'true';
  }

  clearHover() {
    const hadHover = Boolean(this.hoverPoint);
    this.hoverPoint = null;
    if (hadHover) {
      this.renderMarkers();
    }
    if (this.tooltip) {
      this.tooltip.dataset.visible = 'false';
    }
    this.container.classList.remove('has-hover');
  }

  updatePopoverFromHit(hitPoint) {
    if (!this.popover || !hitPoint) return;
    const { x, y, point } = hitPoint;
    const href = point?.url || buildObservationUrl(point?.id);
    if (href) {
      this.popover.href = href;
    } else {
      this.popover.removeAttribute('href');
    }
    if (this.popoverThumb) {
      if (point?.photoUrl) {
        this.popoverThumb.hidden = false;
        if (this.popoverThumb.src !== point.photoUrl) {
          this.popoverThumb.src = point.photoUrl;
        }
      } else {
        this.popoverThumb.hidden = true;
        this.popoverThumb.removeAttribute('src');
      }
    }
    if (this.popoverObserver) {
      this.popoverObserver.textContent = point?.observerName || 'Unknown observer';
    }
    if (this.popoverDate) {
      const dateText = point?.fullDateLabel || labelForDayOfYear(point?.doy);
      this.popoverDate.textContent = dateText || 'Date unavailable';
    }
    this.popover.style.left = `${x}px`;
    this.popover.style.top = `${y}px`;
    this.popover.dataset.visible = 'true';
  }

  positionPopover() {
    if (!this.popover) return;
    if (!this.selectedPointId) {
      this.hidePopover();
      return;
    }
    const match = this.hitPoints.find((pt) => pt.id === this.selectedPointId);
    if (!match) {
      this.hidePopover();
      return;
    }
    this.updatePopoverFromHit(match);
  }

  hidePopover() {
    if (this.popover) {
      this.popover.dataset.visible = 'false';
    }
  }

  clearSelection() {
    this.selectedPointId = null;
    this.hidePopover();
  }

  findClosestPoint(x, y, threshold = 10) {
    let closest = null;
    let minDistSq = threshold * threshold;
    this.hitPoints.forEach((pt) => {
      const dx = pt.x - x;
      const dy = pt.y - y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= minDistSq) {
        minDistSq = distSq;
        closest = pt;
      }
    });
    return closest;
  }
}

function projectPoint(lat, lon, zoom) {
  const tileSize = 256;
  const scale = tileSize * 2 ** zoom;
  const boundedLat = clampLat(lat);
  const phi = (boundedLat * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  const x = ((lon + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinPhi) / (1 - sinPhi)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function unprojectPoint(x, y, zoom) {
  const tileSize = 256;
  const scale = tileSize * 2 ** zoom;
  const lon = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: clampLat(lat), lon: normalizeLon(lon) };
}

function wrapTileIndex(x, max) {
  return ((x % max) + max) % max;
}

function normalizeCenter({ lat = 0, lon = 0 }) {
  return { lat: clampLat(lat), lon: normalizeLon(lon) };
}

function normalizeLon(lon) {
  return ((lon + 540) % 360) - 180;
}

function clampLat(lat) {
  return Math.max(-85, Math.min(85, lat));
}

function setupAutocomplete({ input, datalist, fetchSuggestions, onMatch }) {
  if (!input || !datalist || typeof fetchSuggestions !== 'function') return;
  let controller;
  let lastResults = [];

  const debouncedFetch = debounce(async (query) => {
    if (controller) controller.abort();
    controller = new AbortController();
    try {
      const items = await fetchSuggestions(query, controller.signal);
      lastResults = items;
      renderOptions(datalist, items);
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error(error);
    }
  }, AUTOCOMPLETE_DELAY);

  input.addEventListener('input', (event) => {
    if (onMatch) onMatch(null);
    const value = event.target.value.trim();
    if (value.length < AUTOCOMPLETE_MIN_CHARS) {
      datalist.innerHTML = '';
      lastResults = [];
      return;
    }
    debouncedFetch(value);
  });

  const finalizeMatch = () => {
    if (!onMatch) return;
    const option = Array.from(datalist.options).find((opt) => opt.value === input.value);
    const idx = option ? Number(option.dataset.index) : -1;
    const match =
      Number.isFinite(idx) && idx >= 0
        ? lastResults[idx] || null
        : lastResults.find((item) => item.value === input.value) || null;
    onMatch(match);
  };

  input.addEventListener('change', finalizeMatch);
  input.addEventListener('blur', finalizeMatch);
}

function renderOptions(datalist, items) {
  datalist.innerHTML = '';
  const fragment = document.createDocumentFragment();
  items.forEach((item, idx) => {
    const option = document.createElement('option');
    option.value = item.value;
    option.textContent = item.label || item.value;
    option.dataset.index = String(idx);
    fragment.appendChild(option);
  });
  datalist.appendChild(fragment);
}

async function fetchTaxaSuggestions(query, signal) {
  const url = new URL(TAXA_AUTOCOMPLETE_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('per_page', '10');
  const payload = await fetchJson(url.toString(), signal);
  return (payload.results || []).map((taxon) => ({
    value: taxon.name,
    label: taxon.preferred_common_name ? `${taxon.name} (${taxon.preferred_common_name})` : taxon.name,
    meta: { id: taxon.id },
  }));
}

async function fetchPlaceSuggestions(query, signal) {
  const url = new URL(PLACES_AUTOCOMPLETE_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('per_page', '10');
  const payload = await fetchJson(url.toString(), signal);
  return (payload.results || []).map((place) => ({
    value: place.display_name || place.name,
    label: place.display_name || place.name,
    meta: { id: place.id },
  }));
}

async function fetchJson(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Autocomplete request failed (${response.status})`);
  }
  return response.json();
}

function debounce(callback, delay) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => callback(...args), delay);
  };
}
