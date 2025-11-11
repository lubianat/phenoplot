import {
  API_URL,
  TAXA_AUTOCOMPLETE_URL,
  PLACES_AUTOCOMPLETE_URL,
  PER_PAGE,
  BASE_QUERY,
  PHENOLOGY_TERM_ID,
  PHENOLOGY_TERM_VALUES,
  MAX_RESULTS_LIMIT,
} from './constants.js';
import { clamp } from './utils.js';

const MAX_PARALLEL_REQUESTS = 10;

export async function fetchObservations({
  species,
  speciesId,
  placeId,
  phenology,
  maxResults,
  onProgress,
}) {
  const cappedMax = clamp(Math.floor(maxResults), 1, MAX_RESULTS_LIMIT);
  const baseParams = new URLSearchParams({
    per_page: PER_PAGE.toString(),
    order: 'desc',
    order_by: 'random',
    fields: 'id,geojson,observed_on_details,observed_on,user,photos,taxon',
  });

  Object.entries(BASE_QUERY).forEach(([key, value]) => {
    if (value != null && value !== '') baseParams.set(key, value);
  });

  if (speciesId) baseParams.set('taxon_id', speciesId);
  else baseParams.delete('taxon_id');
  if (species) baseParams.set('taxon_name', species);
  else baseParams.delete('taxon_name');
  if (placeId) baseParams.set('place_id', placeId);
  else baseParams.delete('place_id');

  if (phenology && PHENOLOGY_TERM_VALUES[phenology]) {
    baseParams.set('term_id', PHENOLOGY_TERM_ID);
    baseParams.set('term_value_id', PHENOLOGY_TERM_VALUES[phenology]);
  } else {
    baseParams.delete('term_id');
    baseParams.delete('term_value_id');
  }

  const fetchPage = async (pageNumber) => {
    const url = new URL(API_URL);
    baseParams.forEach((value, key) => url.searchParams.set(key, value));
    url.searchParams.set('page', pageNumber.toString());
    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error(`iNaturalist request failed (${response.status})`);
    }
    const payload = await response.json();
    return {
      batch: payload.results || [],
      totalResults: typeof payload.total_results === 'number' ? payload.total_results : null,
    };
  };

  const pageResults = new Map();
  let totalFetched = 0;
  let totalExpected = null;
  let totalResultsRaw = null;
  let reachedEnd = false;
  let nextPage = 1;

  const worker = async () => {
    while (true) {
      if (reachedEnd) break;
      const currentPage = nextPage++;
      const { batch, totalResults } = await fetchPage(currentPage);
      pageResults.set(currentPage, batch);

      if (totalResults != null) {
        if (totalExpected == null) {
          totalExpected = Math.min(totalResults, cappedMax);
        }
        if (totalResultsRaw == null) {
          totalResultsRaw = totalResults;
        }
      }

      totalFetched += batch.length;
      onProgress?.({
        fetched: Math.min(totalFetched, cappedMax),
        totalExpected,
      });

      if (batch.length < PER_PAGE || totalFetched >= cappedMax) {
        reachedEnd = true;
      }
    }
  };

  const workerCount = Math.min(
    MAX_PARALLEL_REQUESTS,
    Math.max(1, Math.ceil(cappedMax / PER_PAGE))
  );
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const orderedResults = Array.from(pageResults.keys())
    .sort((a, b) => a - b)
    .flatMap((page) => pageResults.get(page));

  return {
    observations: orderedResults.slice(0, cappedMax),
    totalResults: totalResultsRaw,
  };
}

export async function fetchTaxaSuggestions(query, signal) {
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

export async function fetchPlaceSuggestions(query, signal) {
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

export async function fetchMissingPhenologyCount({ speciesId, placeId, signal }) {
  if (!speciesId) return null;
  const params = new URLSearchParams({
    per_page: '1',
    page: '1',
    without_term_id: PHENOLOGY_TERM_ID,
  });
  Object.entries(BASE_QUERY).forEach(([key, value]) => {
    if (value != null && value !== '') params.set(key, value);
  });
  params.set('taxon_id', speciesId);
  if (placeId) params.set('place_id', placeId);

  const response = await fetch(`${API_URL}?${params.toString()}`, { signal });
  if (!response.ok) {
    throw new Error(`Missing-phenology request failed (${response.status})`);
  }
  const payload = await response.json();
  if (typeof payload.total_results === 'number') return payload.total_results;
  return null;
}

async function fetchJson(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Autocomplete request failed (${response.status})`);
  }
  return response.json();
}
