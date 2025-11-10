import {
  AUTOCOMPLETE_MIN_CHARS,
  PLACES_AUTOCOMPLETE_URL,
  TAXA_AUTOCOMPLETE_URL
} from '../constants.js';
import { jsonFetch } from './http.js';

const createAutocompleteService = (endpoint) => {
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
      const suggestions = payload?.results ?? [];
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

export const taxaAutocomplete = createAutocompleteService(TAXA_AUTOCOMPLETE_URL);
export const placeAutocomplete = createAutocompleteService(PLACES_AUTOCOMPLETE_URL);
