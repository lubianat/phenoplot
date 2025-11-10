import {
  AUTOCOMPLETE_MIN_CHARS,
  PLACES_AUTOCOMPLETE_URL,
  TAXA_AUTOCOMPLETE_URL
} from '../constants.js';
import { jsonFetch } from './http.js';

const createAutocompleteService = (endpoint, mapResult) => {
  const cache = new Map();
  let inFlightController = null;

  const fetchSuggestions = async (query = '', options = {}) => {
    const { signal } = options;
    const sanitized = query.trim();
    if (sanitized.length < AUTOCOMPLETE_MIN_CHARS) {
      return [];
    }

    if (cache.has(sanitized)) {
      return cache.get(sanitized);
    }

    if (inFlightController) {
      inFlightController.abort();
    }
    inFlightController = new AbortController();

    const compositeSignal = signal
      ? mergeSignals(signal, inFlightController.signal)
      : inFlightController.signal;

    try {
      const payload = await jsonFetch(endpoint, {
        params: { q: sanitized, per_page: 8, order_by: 'observations_count' },
        signal: compositeSignal
      });
      const suggestions = (payload?.results ?? []).map(mapResult).filter(Boolean);
      cache.set(sanitized, suggestions);
      return suggestions;
    } finally {
      inFlightController = null;
    }
  };

  return {
    fetchSuggestions,
    clearCache: () => cache.clear()
  };
};

const mergeSignals = (signalA, signalB) => {
  if (!signalA) return signalB;
  if (!signalB) return signalA;
  const controller = new AbortController();

  const forwardAbort = (source) => {
    if (source.aborted) {
      controller.abort(source.reason);
    } else {
      source.addEventListener('abort', () => controller.abort(source.reason), { once: true });
    }
  };

  forwardAbort(signalA);
  forwardAbort(signalB);

  return controller.signal;
};

const formatTaxonSuggestion = (taxon) => {
  if (!taxon) return null;
  const label = taxon.preferred_common_name
    ? `${taxon.name} (${taxon.preferred_common_name})`
    : taxon.name;
  return {
    id: taxon.id ? String(taxon.id) : '',
    value: taxon.name || '',
    label: label || taxon.name || '',
    meta: {
      rank: taxon.rank,
      preferred_common_name: taxon.preferred_common_name ?? ''
    }
  };
};

const formatPlaceSuggestion = (place) => {
  if (!place) return null;
  const label = place.display_name || place.name || '';
  return {
    id: place.id ? String(place.id) : '',
    value: label,
    label,
    meta: {
      admin_level: place.admin_level
    }
  };
};

export const taxaAutocomplete = createAutocompleteService(TAXA_AUTOCOMPLETE_URL, formatTaxonSuggestion);
export const placeAutocomplete = createAutocompleteService(
  PLACES_AUTOCOMPLETE_URL,
  formatPlaceSuggestion
);
