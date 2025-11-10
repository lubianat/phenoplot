import { ANGIOSPERM_TAXON_ID, RANDOM_TAXA_PAGE_SIZE } from '../constants.js';
import { jsonFetch } from './http.js';

const TAXA_ENDPOINT = 'https://api.inaturalist.org/v1/taxa';
let cachedTotalResults = null;

const randomIntInclusive = (min, max) => {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  return Math.floor(Math.random() * (high - low + 1)) + low;
};

const fetchTaxaPage = async (page, perPage = RANDOM_TAXA_PAGE_SIZE, signal) => {
  const params = {
    taxon_id: ANGIOSPERM_TAXON_ID,
    rank: 'species',
    is_active: 'true',
    per_page: perPage,
    page,
    order_by: 'observations_count',
    order: 'desc'
  };

  return jsonFetch(TAXA_ENDPOINT, { params, signal });
};

const pickRandomTaxon = (list = []) => {
  if (!list.length) {
    throw new Error('No angiosperm taxa returned.');
  }
  const index = randomIntInclusive(0, list.length - 1);
  return list[index];
};

export const fetchRandomAngiospermSpecies = async (signal) => {
  const perPage = RANDOM_TAXA_PAGE_SIZE;

  if (!cachedTotalResults) {
    const initial = await fetchTaxaPage(1, perPage, signal);
    const initialResults = initial?.results ?? [];
    if (!initialResults.length) {
      throw new Error('No angiosperm taxa returned.');
    }
    cachedTotalResults = initial?.total_results || initialResults.length;
    if (cachedTotalResults <= perPage) {
      return pickRandomTaxon(initialResults);
    }
  }

  const totalPages = Math.max(1, Math.ceil(cachedTotalResults / perPage));
  const page = randomIntInclusive(1, totalPages);
  const payload = await fetchTaxaPage(page, perPage, signal);
  const taxon = pickRandomTaxon(payload?.results ?? []);

  return {
    id: taxon.id ? String(taxon.id) : '',
    name: taxon.name || '',
    label: taxon.preferred_common_name
      ? `${taxon.name} (${taxon.preferred_common_name})`
      : taxon.name || 'Unknown taxon'
  };
};
