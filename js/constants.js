export const API_URL = 'https://api.inaturalist.org/v1/observations';
export const TAXA_AUTOCOMPLETE_URL = 'https://api.inaturalist.org/v1/taxa/autocomplete';
export const PLACES_AUTOCOMPLETE_URL = 'https://api.inaturalist.org/v1/places/autocomplete';
export const PER_PAGE = 200;
export const BASE_YEAR = 2004;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const MAX_RESULTS_LIMIT = 2000;
export const MIN_RESULTS_LIMIT = 50;
export const AUTOCOMPLETE_DELAY = 250;
export const AUTOCOMPLETE_MIN_CHARS = 2;
export const DEFAULT_MAP_VIEW = { center: [0, 0], zoom: 2 };
export const PHENOLOGY_TERM_ID = '12';
export const PHENOLOGY_TERM_VALUES = { flowering: '13', fruiting: '14' };
export const BASE_QUERY = {
  taxon_id: '47125',
  verifiable: 'any',
  quality_grade: 'any',
  include: 'taxon',
};

export const CATEGORY_CONFIG = [
  {
    key: 'flowering',
    label: 'Flowering',
    phenology: 'flowering',
    mapId: 'map-flowering',
    countId: 'count-flowering',
    progressId: 'progress-flowering',
    speciesLabelId: 'species-label-flowering',
  },
  {
    key: 'fruiting',
    label: 'Fruiting',
    phenology: 'fruiting',
    mapId: 'map-fruiting',
    countId: 'count-fruiting',
    progressId: 'progress-fruiting',
    speciesLabelId: 'species-label-fruiting',
  },
];

export const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = [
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

export const COLOR_STOPS = [
  { t: 0, color: '#0d1b2a' },
  { t: 0.2, color: '#3a0ca3' },
  { t: 0.4, color: '#c9184a' },
  { t: 0.6, color: '#ffb703' },
  { t: 0.8, color: '#06d6a0' },
  { t: 1, color: '#0d1b2a' },
];
