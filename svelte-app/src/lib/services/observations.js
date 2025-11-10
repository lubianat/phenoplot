import {
  API_URL,
  BASE_QUERY,
  MAX_RESULTS_LIMIT,
  PER_PAGE,
  PHENOLOGY_TERM_ID
} from '../constants.js';
import { jsonFetch } from './http.js';

const observationCache = new Map();

const buildParams = ({
  taxonId,
  taxonName,
  placeId,
  phenologyValue,
  page = 1
}) => {
  /** @type {Record<string, any>} */
  const base = {
    ...BASE_QUERY,
    page,
    per_page: PER_PAGE,
    order: 'desc',
    order_by: 'observed_on',
    term_id: phenologyValue ? PHENOLOGY_TERM_ID : undefined,
    term_value_id: phenologyValue || undefined,
    place_id: placeId || undefined
  };

  if (taxonId) {
    base.taxon_id = taxonId;
  } else {
    delete base.taxon_id;
    if (taxonName) {
      base.taxon_name = taxonName;
    }
  }

  return base;
};

const requestObservationPages = async ({
  taxonId,
  taxonName,
  placeId,
  phenologyValue,
  maxResults,
  signal
}) => {
  const safeLimit = Math.max(1, Math.min(maxResults, 10000));
  const collected = [];
  let page = 1;
  let totalResults = null;

  while (collected.length < safeLimit) {
    const payload = await jsonFetch(API_URL, {
      params: buildParams({ taxonId, taxonName, placeId, phenologyValue, page }),
      signal
    });
    const pageResults = payload?.results ?? [];
    totalResults = payload?.total_results ?? totalResults ?? pageResults.length;
    if (!pageResults.length) break;
    collected.push(...pageResults);
    if (pageResults.length < PER_PAGE) break;
    page += 1;
  }

  return {
    total: totalResults ?? collected.length,
    results: collected.slice(0, safeLimit)
  };
};

export const fetchObservations = async (options) => {
  const key = JSON.stringify({
    taxonId: options.taxonId || BASE_QUERY.taxon_id,
    taxonName: options.taxonName || '',
    placeId: options.placeId || '',
    phenologyValue: options.phenologyValue || '',
    maxResults: options.maxResults || MAX_RESULTS_LIMIT
  });

  if (observationCache.has(key)) {
    return observationCache.get(key);
  }

  const data = await requestObservationPages(options);
  observationCache.set(key, data);
  return data;
};

export const clearObservationCache = () => observationCache.clear();
