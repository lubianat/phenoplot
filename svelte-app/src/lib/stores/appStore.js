import { derived, get, writable } from 'svelte/store';
import {
  COLOR_PALETTES,
  DEFAULT_PALETTE_KEY,
  DEFAULT_PHENOPHASE_VISIBILITY,
  DEFAULT_RESULTS_LIMIT,
  DEFAULT_TAXON_ID,
  DEFAULT_TAXON_QUERY,
  EXTENDED_MAX_RESULTS_LIMIT,
  MAX_RESULTS_LIMIT,
  MIN_RESULTS_LIMIT,
  PANEL_CONFIG
} from '../constants.js';
import { fetchObservations } from '../services/observations.js';
import { fetchRandomAngiospermSpecies } from '../services/taxa.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const buildInitialPanels = () =>
  PANEL_CONFIG.map((panel) => ({
    ...panel,
    count: 0,
    loadingText: 'Idle.',
    isVisible: DEFAULT_PHENOPHASE_VISIBILITY[panel.key]
  }));

const resolvePlaceId = (filters) => {
  if (filters.placeId) return filters.placeId;
  const candidate = filters.placeQuery?.trim();
  if (candidate && /^\d+$/.test(candidate)) {
    return candidate;
  }
  return '';
};

const createInitialState = () => ({
  filters: {
    taxonQuery: DEFAULT_TAXON_QUERY,
    taxonId: DEFAULT_TAXON_ID,
    placeQuery: '',
    placeId: '',
    paletteKey: DEFAULT_PALETTE_KEY,
    maxResults: DEFAULT_RESULTS_LIMIT,
    highVolumeEnabled: false,
    phenophaseVisibility: { ...DEFAULT_PHENOPHASE_VISIBILITY }
  },
  status: {
    phase: 'idle',
    message: 'Pick a taxon and optionally a place to begin.'
  },
  panels: buildInitialPanels(),
  datasets: {
    flowering: null,
    fruiting: null,
    any: null
  },
  selection: null,
  randomizing: false
});

const createAppStore = () => {
  const store = writable(createInitialState());
  const { subscribe, update, set } = store;
  let activeFetchController = null;

  const setFilters = (mutator) =>
    update((state) => {
      const nextFilters = {
        ...state.filters,
        phenophaseVisibility: { ...state.filters.phenophaseVisibility }
      };
      mutator(nextFilters);
      return {
        ...state,
        filters: nextFilters
      };
    });

  const setStatus = (status) =>
    update((state) => ({
      ...state,
      status: {
        ...state.status,
        ...status
      }
    }));

  const cancelFetch = () => {
    if (!activeFetchController) return;
    activeFetchController.abort();
    activeFetchController = null;
    update((state) => ({
      ...state,
      status: { phase: 'idle', message: 'Fetch cancelled.' },
      panels: state.panels.map((panel) => ({
        ...panel,
        loadingText: panel.isVisible ? 'Cancelled' : panel.loadingText
      }))
    }));
  };

  const setRandomizing = (value) =>
    update((state) => ({
      ...state,
      randomizing: value
    }));

  const submit = async () => {
    const snapshot = get(store);
    const { filters } = snapshot;
    const trimmedTaxon = (filters.taxonQuery || '').trim();
    if (!trimmedTaxon) {
      setStatus({ phase: 'error', message: 'Enter a taxon name to continue.' });
      return;
    }
    const visiblePanels = PANEL_CONFIG.filter((panel) => filters.phenophaseVisibility[panel.key]);
    if (!visiblePanels.length) {
      setStatus({ phase: 'error', message: 'Select at least one phenophase to continue.' });
      return;
    }
    const placeId = resolvePlaceId(filters);

    if (activeFetchController) {
      activeFetchController.abort();
    }
    const controller = new AbortController();
    activeFetchController = controller;

    update((state) => ({
      ...state,
      status: { phase: 'fetching', message: 'Fetching observations…' },
      panels: state.panels.map((panel) => ({
        ...panel,
        count: 0,
        loadingText: filters.phenophaseVisibility[panel.key] ? 'Fetching…' : 'Hidden',
        isVisible: filters.phenophaseVisibility[panel.key]
      })),
      datasets: {
        flowering: null,
        fruiting: null,
        any: null
      }
    }));

    try {
      const promises = visiblePanels.map((panel) =>
        fetchObservations({
          taxonId: filters.taxonId,
          taxonName: trimmedTaxon,
          placeId,
          phenologyValue: panel.phenologyValue,
          maxResults: filters.maxResults,
          signal: controller.signal
        }).then((data) => ({ key: panel.key, data }))
      );

      const results = await Promise.all(promises);

      update((state) => {
        const panelResultMap = new Map(results.map((entry) => [entry.key, entry.data]));
        const nextDatasets = { ...state.datasets };
        const nextPanels = state.panels.map((panel) => {
          const payload = panelResultMap.get(panel.key);
          if (!payload) {
            return {
              ...panel,
              loadingText: panel.isVisible ? 'Skipped' : 'Hidden'
            };
          }
          nextDatasets[panel.key] = payload.results;
          return {
            ...panel,
            count: payload.results.length,
            loadingText: payload.results.length
              ? `${payload.results.length.toLocaleString()} records`
              : 'No observations returned'
          };
        });

        return {
          ...state,
          panels: nextPanels,
          datasets: nextDatasets,
          status: {
            phase: results.length ? 'ready' : 'idle',
            message: results.length ? 'Fetched latest observations.' : 'No observations returned.'
          }
        };
      });
    } catch (error) {
      if (error?.name === 'AbortError') {
        return;
      }
      console.error(error);
      setStatus({
        phase: 'error',
        message: 'Unable to fetch observations. Try again in a moment.'
      });
    } finally {
      if (activeFetchController === controller) {
        activeFetchController = null;
      }
    }
  };

  return {
    subscribe,
    reset: () => set(createInitialState()),
    setTaxonQuery: (value) =>
      setFilters((filters) => {
        filters.taxonQuery = value;
        filters.taxonId = '';
      }),
    setTaxonId: (value) =>
      setFilters((filters) => {
        filters.taxonId = value || '';
      }),
    setPlaceQuery: (value) =>
      setFilters((filters) => {
        filters.placeQuery = value;
        filters.placeId = '';
      }),
    setPlaceId: (value) =>
      setFilters((filters) => {
        filters.placeId = value || '';
      }),
    setPalette: (value) =>
      setFilters((filters) => {
        const paletteExists = COLOR_PALETTES.some((palette) => palette.key === value);
        filters.paletteKey = paletteExists ? value : DEFAULT_PALETTE_KEY;
      }),
    setMaxResults: (value) =>
      setFilters((filters) => {
        const ceiling = filters.highVolumeEnabled ? EXTENDED_MAX_RESULTS_LIMIT : MAX_RESULTS_LIMIT;
        const parsed = Number(value) || MIN_RESULTS_LIMIT;
        filters.maxResults = clamp(parsed, MIN_RESULTS_LIMIT, ceiling);
      }),
    setHighVolumeEnabled: (enabled) =>
      setFilters((filters) => {
        filters.highVolumeEnabled = Boolean(enabled);
        if (!filters.highVolumeEnabled && filters.maxResults > MAX_RESULTS_LIMIT) {
          filters.maxResults = MAX_RESULTS_LIMIT;
        }
      }),
    setPhenophaseVisibility: ({ key, value }) =>
      setFilters((filters) => {
        if (!(key in filters.phenophaseVisibility)) return;
        const current = filters.phenophaseVisibility[key];
        if (current === value) return;
        const enabledKeys = Object.entries(filters.phenophaseVisibility).filter(
          ([, visible]) => visible
        );
        if (!value && enabledKeys.length <= 1) {
          return;
        }
        filters.phenophaseVisibility[key] = value;
      }),
    randomizeTaxon: async () => {
      const snapshot = get(store);
      if (snapshot.randomizing) return;
      setRandomizing(true);
      setStatus({ phase: 'randomizing', message: 'Picking a random angiosperm…' });
      try {
        const taxon = await fetchRandomAngiospermSpecies();
        setFilters((filters) => {
          filters.taxonQuery = taxon.name || filters.taxonQuery;
          filters.taxonId = taxon.id || '';
        });
        setStatus({
          phase: 'ready',
          message: `Random species selected: ${taxon.label || taxon.name || 'Unknown taxon'}.`
        });
      } catch (error) {
        console.error(error);
        setStatus({
          phase: 'error',
          message: error?.message || 'Unable to fetch a random angiosperm.'
        });
      } finally {
        setRandomizing(false);
      }
    },
    cancelFetch,
    submit
  };
};

export const appStore = createAppStore();

export const activePalette = derived(appStore, ($state) => {
  const palette =
    COLOR_PALETTES.find((entry) => entry.key === $state.filters.paletteKey) ?? COLOR_PALETTES[0];
  return palette;
});

export const viewSummary = derived(appStore, ($state) => {
  const { filters } = $state;
  const taxonPart = filters.taxonQuery ? filters.taxonQuery : 'Pick a taxon';
  const placePart = filters.placeQuery ? filters.placeQuery : 'any place';
  const palette =
    COLOR_PALETTES.find((entry) => entry.key === filters.paletteKey) ?? COLOR_PALETTES[0];
  return `${taxonPart} · ${placePart} · up to ${filters.maxResults.toLocaleString()} per panel · ${palette.label}`;
});
