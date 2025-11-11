import {
  CATEGORY_CONFIG,
  AUTOCOMPLETE_DELAY,
  AUTOCOMPLETE_MIN_CHARS,
  MAX_RESULTS_LIMIT,
  MIN_RESULTS_LIMIT,
  MONTH_LABELS,
  PHENOLOGY_TERM_ID,
} from './constants.js';
import {
  fetchObservations,
  fetchTaxaSuggestions,
  fetchPlaceSuggestions,
  fetchMissingPhenologyCount,
} from './api.js';
import { SimpleMap } from './map.js';
import {
  clamp,
  toPoints,
  computeBounds,
  formatProgressMessage,
  debounce,
  colorForDay,
} from './utils.js';
import { t, applyTranslations, getLanguagePreference, setLanguagePreference, formatNumber } from './i18n.js';

const mapStore = new Map();
let missingSummaryController = null;

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('controls');
  const speciesInput = document.getElementById('species');
  const speciesOptions = document.getElementById('species-options');
  const speciesIdField = document.getElementById('species-id');
  const placeInput = document.getElementById('place-input');
  const placeOptions = document.getElementById('place-options');
  const placeIdField = document.getElementById('place-id');
  const maxResultsField = document.getElementById('max-results');
  const submitButton = form.querySelector('button[type="submit"]');

  const urlParams = new URLSearchParams(window.location.search);
  const pendingLang = urlParams.get('lang');
  if (pendingLang) {
    setLanguagePreference(pendingLang);
  }

  if (maxResultsField) {
    maxResultsField.max = String(MAX_RESULTS_LIMIT);
  }

  applyStateFromQuery({ speciesInput, speciesIdField, placeInput, placeIdField, maxResultsField }, urlParams);
  drawLegend();

  const languagePicker = document.getElementById('language-picker');

  const handleLanguageChange = () => {
    applyTranslations(document);
    if (languagePicker) {
      languagePicker.value = getLanguagePreference();
    }
    updateViewSummary();
    refreshMissingPhenologySummary();
  };

  handleLanguageChange();

  if (languagePicker) {
    languagePicker.addEventListener('change', (event) => {
      setLanguagePreference(event.target.value);
      handleLanguageChange();
      syncUrlState();
    });
  }

  const scheduleStateRefresh = debounce(() => {
    updateViewSummary();
    refreshMissingPhenologySummary();
  }, 400);

  if (speciesInput) speciesInput.addEventListener('input', scheduleStateRefresh);
  if (placeInput) placeInput.addEventListener('input', scheduleStateRefresh);
  if (maxResultsField) {
    maxResultsField.addEventListener('change', () => {
      syncUrlState();
    });
  }

  setupAutocomplete({
    input: speciesInput,
    datalist: speciesOptions,
    fetchSuggestions: (query, signal) => fetchTaxaSuggestions(query, signal),
    onMatch: (match) => {
      if (!speciesIdField) return;
      speciesIdField.value = match?.meta?.id ? String(match.meta.id) : '';
      refreshMissingPhenologySummary();
      updateViewSummary();
    },
  });

  setupAutocomplete({
    input: placeInput,
    datalist: placeOptions,
    fetchSuggestions: (query, signal) => fetchPlaceSuggestions(query, signal),
    onMatch: (match) => {
      placeIdField.value = match?.meta?.id ? String(match.meta.id) : '';
      refreshMissingPhenologySummary();
      updateViewSummary();
    },
  });

  const exampleButtons = document.querySelectorAll('[data-example-species]');
  exampleButtons.forEach((button) => {
    button.addEventListener('click', () => {
      applyPresetExample({
        species: button.dataset.exampleSpecies || '',
        speciesId: button.dataset.exampleSpeciesId || '',
        placeId: button.dataset.examplePlaceId || '',
        placeLabel: button.dataset.examplePlaceLabel || '',
      });
      form?.requestSubmit();
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    updateViewSummary();

    const species = speciesInput.value.trim();
    if (!species) {
      setStatus(t('status.enterSpecies'), true);
      return;
    }

    const activeCategories = getActiveCategories();
    const speciesId = speciesIdField?.value.trim();
    if (!speciesId) {
      setStatus(t('status.selectSpeciesSuggestion'), true);
      return;
    }
    const placeId = resolvePlaceId(placeIdField.value, placeInput.value);
    const requestedMax = Number(maxResultsField.value) || 800;
    const maxResults = clamp(requestedMax, MIN_RESULTS_LIMIT, MAX_RESULTS_LIMIT);
    maxResultsField.value = maxResults;
    syncUrlState();
    submitButton.disabled = true;
    setStatus(t('status.fetching'));
    clearAllMaps();

    activeCategories.forEach((category) => {
      updateCount(category.countId, null);
      setPanelProgress(category.progressId, t('panel.starting'));
    });

    try {
      const datasets = await Promise.all(
        activeCategories.map(async (category) => {
          const { observations, totalResults } = await fetchObservations({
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
            totalResults,
          };
        })
      );

      const totalPoints = datasets.reduce((sum, dataset) => sum + dataset.points.length, 0);

      if (!totalPoints) {
        datasets.forEach(({ category, totalResults }) => {
          clearMap(category.mapId);
          updateCount(category.countId, 0, totalResults);
          setPanelProgress(category.progressId, t('panel.noObservations'));
        });
        setStatus(t('status.noResults'), true);
        return;
      }

      datasets.forEach(({ category, points, totalResults }) => {
        if (!points.length) {
          clearMap(category.mapId);
          updateCount(category.countId, 0, totalResults);
          setPanelProgress(category.progressId, t('panel.noObservations'));
          return;
        }
        const bounds = computeBounds(points);
        renderMapPoints({ mapId: category.mapId, points, bounds });
        updateCount(category.countId, points.length, totalResults);
        setPanelProgress(category.progressId, '');
      });

      setStatus(
        t('status.loaded', { count: formatNumber(totalPoints), max: formatNumber(maxResults) })
      );
    } catch (error) {
      console.error(error);
      setStatus(error?.message || t('status.errorGeneric'), true);
      activeCategories.forEach((category) => {
        setPanelProgress(category.progressId, t('panel.failed'));
      });
    } finally {
      submitButton.disabled = false;
    }
  });
});

function setStatus(message, isError = false) {
  const statusEl = document.getElementById('status');
  if (!statusEl) return;
  statusEl.textContent = message;
  statusEl.classList.toggle('text-danger', isError);
  statusEl.classList.toggle('text-muted', !isError);
}

function getActiveCategories() {
  return CATEGORY_CONFIG;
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
  if (!container) throw new Error(`Map container "${mapId}" was not found in the DOM.`);
  const map = new SimpleMap(container);
  mapStore.set(mapId, map);
  return map;
}

function updateCount(id, count, total = null) {
  const el = document.getElementById(id);
  if (!el) return;
  if (count == null) {
    el.textContent = '—';
    return;
  }
  const safe = Math.max(0, count);
  if (Number.isFinite(total) && total >= 0) {
    el.textContent = t('count.outOf', {
      count: formatNumber(safe),
      total: formatNumber(Math.max(0, total)),
    });
  } else {
    el.textContent = t('count.label', { count: formatNumber(safe) });
  }
}

function setPanelProgress(progressId, message) {
  if (!progressId) return;
  const el = document.getElementById(progressId);
  if (!el) return;
  el.textContent = message || '';
}

function clearAllMaps() {
  CATEGORY_CONFIG.forEach((category) => {
    if (mapStore.has(category.mapId)) {
      const map = mapStore.get(category.mapId);
      map.clear();
      map.resetView();
    }
    updateCount(category.countId, null);
    setPanelProgress(category.progressId, '');
  });
}

function updateViewSummary() {
  const summaryEl = document.getElementById('view-summary');
  const species = document.getElementById('species')?.value.trim();
  const rawPlace = document.getElementById('place-input')?.value.trim();
  const phenophases = CATEGORY_CONFIG.map((category) => t(`panels.${category.key}`));
  const pieces = [];
  if (species) pieces.push(species);
  const placeLabel = getPlaceLabel(rawPlace);
  if (placeLabel) pieces.push(placeLabel);
  if (phenophases.length) pieces.push(t('summary.panels', { list: phenophases.join(', ') }));
  if (summaryEl) {
    summaryEl.textContent = pieces.join(' · ');
  }
  updatePanelSpeciesLabels(species);
}

function updatePanelSpeciesLabels(speciesName) {
  CATEGORY_CONFIG.forEach((category) => {
    if (!category.speciesLabelId) return;
    const el = document.getElementById(category.speciesLabelId);
    if (!el) return;
    if (speciesName) {
      el.textContent = speciesName;
      el.hidden = false;
    } else {
      el.textContent = '';
      el.hidden = true;
    }
  });
}

function drawLegend() {
  const canvas = document.getElementById('legend-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  const leftPad = 40;
  const rightPad = 40;
  const barY = 20;
  const barHeight = 26;
  const barWidth = width - leftPad - rightPad;

  for (let x = 0; x < barWidth; x += 1) {
    const fraction = x / barWidth;
    const doy = Math.round(fraction * 365) + 1;
    ctx.fillStyle = colorForDay(doy);
    ctx.fillRect(leftPad + x, barY, 1, barHeight);
  }

  ctx.strokeStyle = '#0f172a';
  ctx.strokeRect(leftPad, barY, barWidth, barHeight);

  ctx.fillStyle = '#0f172a';
  ctx.font = '12px Inter, system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const divisor = Math.max(MONTH_LABELS.length - 1, 1);
  MONTH_LABELS.forEach((month, idx) => {
    const fraction = idx / divisor;
    const x = leftPad + fraction * barWidth;
    ctx.beginPath();
    ctx.moveTo(x, barY + barHeight);
    ctx.lineTo(x, barY + barHeight + 8);
    ctx.stroke();
    ctx.fillText(month, x, barY + barHeight + 10);
  });
}

function setupAutocomplete({ input, datalist, fetchSuggestions, onMatch }) {
  if (!input || typeof fetchSuggestions !== 'function') return;
  let controller = null;
  let lastResults = [];
  let suppressFetch = false;
  const supportsAbort = typeof AbortController !== 'undefined';
  const fallbackPanel = createFallbackPanel(datalist || input);
  if (datalist && input.hasAttribute('list')) {
    input.removeAttribute('list');
    datalist.setAttribute('data-detached', 'true');
  }

  const hideFallbackPanel = () => {
    if (fallbackPanel) fallbackPanel.hidden = true;
  };

  const showFallbackPanel = () => {
    if (fallbackPanel && lastResults.length) {
      fallbackPanel.hidden = false;
    }
  };

  const handleOutsidePointer = (event) => {
    if (!fallbackPanel || fallbackPanel.hidden) return;
    if (event.target === input || fallbackPanel.contains(event.target)) return;
    hideFallbackPanel();
  };

  if (fallbackPanel) {
    document.addEventListener('pointerdown', handleOutsidePointer);
  }

  const finalizeMatch = (forcedMatch = null) => {
    if (!onMatch) return;
    if (forcedMatch) {
      onMatch(forcedMatch);
      return;
    }
    const option = datalist
      ? Array.from(datalist.options).find((opt) => opt.value === input.value)
      : null;
    const idx = option ? Number(option.dataset.index) : -1;
    const match =
      Number.isFinite(idx) && idx >= 0
        ? lastResults[idx] || null
        : lastResults.find((item) => item.value === input.value) || null;
    onMatch(match);
  };

  const handleSelect = (match) => {
    if (!match) return;
    suppressFetch = true;
    if (supportsAbort && controller) {
      controller.abort();
      controller = null;
    }
    lastResults = [];
    hideFallbackPanel();
    input.value = match.value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    finalizeMatch(match);
  };

  const updateSuggestions = (items) => {
    lastResults = Array.isArray(items) ? items : [];
    if (datalist) {
      renderOptions(datalist, lastResults);
    }
    renderFallbackPanel(fallbackPanel, lastResults, handleSelect);
    if (lastResults.length) {
      showFallbackPanel();
    } else {
      hideFallbackPanel();
    }
  };

  const debouncedFetch = debounce(async (query) => {
    if (supportsAbort && controller) {
      controller.abort();
    }
    controller = supportsAbort ? new AbortController() : null;
    try {
      const items = await fetchSuggestions(query, controller?.signal);
      updateSuggestions(items);
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error(error);
    } finally {
      controller = null;
    }
  }, AUTOCOMPLETE_DELAY);

  input.addEventListener('input', (event) => {
    if (suppressFetch) {
      suppressFetch = false;
      return;
    }
    if (onMatch) onMatch(null);
    const value = event.target.value.trim();
    if (value.length < AUTOCOMPLETE_MIN_CHARS) {
      if (datalist) datalist.innerHTML = '';
      lastResults = [];
      hideFallbackPanel();
      return;
    }
    debouncedFetch(value);
  });

  input.addEventListener('focus', () => {
    showFallbackPanel();
  });

  input.addEventListener('change', () => finalizeMatch());
  input.addEventListener('blur', () => {
    finalizeMatch();
    hideFallbackPanel();
  });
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

function createFallbackPanel(anchor) {
  if (!anchor || !anchor.parentNode) return null;
  const panel = document.createElement('div');
  panel.className = 'autocomplete-panel';
  panel.setAttribute('role', 'listbox');
  panel.hidden = true;
  anchor.insertAdjacentElement('afterend', panel);
  return panel;
}

function renderFallbackPanel(panel, items, onSelect) {
  if (!panel) return;
  panel.innerHTML = '';
  if (!items?.length) {
    panel.hidden = true;
    return;
  }
  const fragment = document.createDocumentFragment();
  items.forEach((item, idx) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'autocomplete-item';
    button.textContent = item.label || item.value;
    button.dataset.index = String(idx);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
    });
    button.addEventListener('click', () => {
      if (typeof onSelect === 'function') {
        onSelect(item);
      }
    });
    fragment.appendChild(button);
  });
  panel.appendChild(fragment);
  panel.hidden = false;
  panel.scrollTop = 0;
}

function applyPresetExample({ species, speciesId, placeId, placeLabel }) {
  const speciesInput = document.getElementById('species');
  const speciesIdField = document.getElementById('species-id');
  const placeInput = document.getElementById('place-input');
  const placeIdField = document.getElementById('place-id');
  const maxResultsField = document.getElementById('max-results');
  if (speciesInput) speciesInput.value = species || '';
  if (speciesIdField) speciesIdField.value = speciesId || '';
  if (placeIdField) placeIdField.value = placeId || '';
  if (placeInput) placeInput.value = placeLabel || placeId || '';
  if (maxResultsField) {
    const current = Number(maxResultsField.value) || 800;
    const safeValue = clamp(current, MIN_RESULTS_LIMIT, MAX_RESULTS_LIMIT);
    maxResultsField.value = safeValue;
  }
  updateViewSummary();
  refreshMissingPhenologySummary();
}

function applyStateFromQuery(
  { speciesInput, speciesIdField, placeInput, placeIdField, maxResultsField },
  params = new URLSearchParams(window.location.search)
) {
  if (speciesInput && params.has('species')) {
    speciesInput.value = params.get('species') || '';
  }
  if (speciesIdField && params.has('species_id')) {
    speciesIdField.value = params.get('species_id') || '';
  }
  if (placeIdField && params.has('place_id')) {
    placeIdField.value = params.get('place_id') || '';
  }
  if (placeInput && (params.has('place_label') || params.has('place_id'))) {
    placeInput.value = params.get('place_label') || params.get('place_id') || '';
  }
  if (maxResultsField && params.has('max')) {
    const parsed = Number(params.get('max'));
    const safeValue = clamp(parsed || 800, MIN_RESULTS_LIMIT, MAX_RESULTS_LIMIT);
    maxResultsField.value = safeValue;
  }
}

function getPlaceLabel(rawValue, { includeWorldwide = false } = {}) {
  const trimmed = rawValue?.trim();
  if (!trimmed) {
    return includeWorldwide ? t('summary.placeWorldwide') : '';
  }
  return t('summary.placeNamed', { place: trimmed });
}

function syncUrlState() {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams();
  const speciesInput = document.getElementById('species');
  const speciesIdField = document.getElementById('species-id');
  const placeInput = document.getElementById('place-input');
  const placeIdField = document.getElementById('place-id');
  const maxResultsField = document.getElementById('max-results');

  const species = speciesInput?.value.trim();
  const speciesId = speciesIdField?.value.trim();
  const placeLabel = placeInput?.value.trim();
  const placeId = placeIdField?.value.trim();
  const max = maxResultsField?.value.trim();

  if (species) params.set('species', species);
  if (speciesId) params.set('species_id', speciesId);
  if (placeLabel) params.set('place_label', placeLabel);
  if (placeId) params.set('place_id', placeId);
  if (max) params.set('max', max);
  const langPref = getLanguagePreference();
  if (langPref && langPref !== 'auto') {
    params.set('lang', langPref);
  }

  const newSearch = params.toString();
  const current = `${window.location.pathname}${window.location.search}`;
  const next = `${window.location.pathname}${newSearch ? `?${newSearch}` : ''}`;
  if (current !== next) {
    window.history.replaceState({}, '', next);
  }
}

async function refreshMissingPhenologySummary() {
  const countEl = document.getElementById('missing-count');
  const linkEl = document.getElementById('missing-link');
  const hintEl = document.getElementById('missing-hint');
  const contextEl = document.getElementById('missing-context');
  const speciesInput = document.getElementById('species');
  const speciesIdField = document.getElementById('species-id');
  const placeInput = document.getElementById('place-input');
  const placeIdField = document.getElementById('place-id');
  if (!countEl || !linkEl || !hintEl) return;

  const speciesLabel = speciesInput?.value.trim();
  const rawPlace = placeInput?.value.trim();
  if (contextEl) {
    const pieces = [];
    if (speciesLabel) pieces.push(speciesLabel);
    const placeLabel = getPlaceLabel(rawPlace, { includeWorldwide: true });
    if (placeLabel) pieces.push(placeLabel);
    contextEl.textContent = pieces.join(' · ');
  }

  const speciesId = speciesIdField?.value.trim();
  const placeId = resolvePlaceId(placeIdField?.value || '', placeInput?.value || '');

  syncUrlState();

  if (!speciesId) {
    if (missingSummaryController) {
      missingSummaryController.abort();
      missingSummaryController = null;
    }
    countEl.textContent = '—';
    hintEl.textContent = t('missing.hintIdle');
    linkEl.removeAttribute('href');
    linkEl.classList.add('disabled');
    linkEl.setAttribute('aria-disabled', 'true');
    return;
  }

  if (missingSummaryController) {
    missingSummaryController.abort();
  }
  missingSummaryController = new AbortController();
  countEl.textContent = '…';
  hintEl.textContent = t('missing.hintLoading');
  linkEl.removeAttribute('href');
  linkEl.classList.add('disabled');
  linkEl.setAttribute('aria-disabled', 'true');

  try {
    const total = await fetchMissingPhenologyCount({
      speciesId,
      placeId,
      signal: missingSummaryController.signal,
    });
    const safeTotal = Number.isFinite(total) ? total : 0;
    countEl.textContent = safeTotal.toLocaleString();
    const identifyUrl = new URL('https://www.inaturalist.org/observations/identify');
    identifyUrl.searchParams.set('without_term_id', PHENOLOGY_TERM_ID);
    identifyUrl.searchParams.set('taxon_id', speciesId);
    identifyUrl.searchParams.set('place_id', placeId || 'any');
    linkEl.href = identifyUrl.toString();
    linkEl.classList.remove('disabled');
    linkEl.removeAttribute('aria-disabled');
    hintEl.textContent = placeId ? t('missing.hintPlace') : t('missing.hintGlobal');
  } catch (error) {
    if (error.name === 'AbortError') return;
    console.error(error);
    countEl.textContent = '—';
    hintEl.textContent = t('missing.hintError');
  } finally {
    missingSummaryController = null;
  }
}

function resolvePlaceId(hiddenId, typedValue) {
  if (hiddenId) return hiddenId.trim();
  const candidate = typedValue?.trim();
  if (candidate && /^\d+$/.test(candidate)) return candidate;
  return '';
}
