export const API_URL = 'https://api.inaturalist.org/v1/observations';
export const TAXA_AUTOCOMPLETE_URL = 'https://api.inaturalist.org/v1/taxa/autocomplete';
export const PLACES_AUTOCOMPLETE_URL = 'https://api.inaturalist.org/v1/places/autocomplete';

export const PER_PAGE = 200;
export const BASE_YEAR = 2004;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const MAX_RESULTS_LIMIT = 2000;
export const EXTENDED_MAX_RESULTS_LIMIT = 10000;
export const MIN_RESULTS_LIMIT = 50;
export const AUTOCOMPLETE_DELAY = 250;
export const AUTOCOMPLETE_MIN_CHARS = 2;
export const DEFAULT_MAP_VIEW = { center: [0, 0], zoom: 2 };
export const MAX_PARALLEL_PAGE_REQUESTS = 3;
export const DEFAULT_RESULTS_LIMIT = 800;

export const PHENOLOGY_TERM_ID = '12';
export const PHENOLOGY_TERM_VALUES = {
  flowering: '13',
  fruiting: '14'
};

export const BASE_QUERY = {
  taxon_id: '47125',
  verifiable: 'any',
  quality_grade: 'any',
  include: 'taxon'
};

export const ANGIOSPERM_TAXON_ID = '47125';
export const RANDOM_TAXA_PAGE_SIZE = 30;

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
  'December'
];

export const COLOR_PALETTES = [
  {
    key: 'solstice',
    label: 'Solstice · circular',
    stops: [
      { t: 0, color: '#f97316' },
      { t: 0.12, color: '#f59e0b' },
      { t: 0.24, color: '#fde047' },
      { t: 0.36, color: '#a3e635' },
      { t: 0.5, color: '#22c55e' },
      { t: 0.62, color: '#0ea5e9' },
      { t: 0.74, color: '#2563eb' },
      { t: 0.86, color: '#7c3aed' },
      { t: 0.94, color: '#db2777' },
      { t: 1, color: '#f97316' }
    ]
  },
  {
    key: 'twilight',
    label: 'Twilight · circular',
    stops: [
      { t: 0, color: '#0d1b2a' },
      { t: 0.2, color: '#3a0ca3' },
      { t: 0.4, color: '#c9184a' },
      { t: 0.6, color: '#ffb703' },
      { t: 0.8, color: '#06d6a0' },
      { t: 1, color: '#0d1b2a' }
    ]
  }
];

export const IDENTIFY_URL_TEMPLATE =
  'https://www.inaturalist.org/observations/identify?taxon_id={taxon_id}&without_term_id=12&place_id=any';

export const DEFAULT_TAXON_QUERY = 'Pyrostegia venusta';
export const DEFAULT_TAXON_ID = '58935';
export const DEFAULT_PALETTE_KEY = 'solstice';

export const PANEL_CONFIG = [
  {
    key: 'flowering',
    title: 'Flowering observations',
    subtitle: 'Bloom reports on iNaturalist',
    phenologyValue: PHENOLOGY_TERM_VALUES.flowering
  },
  {
    key: 'fruiting',
    title: 'Fruiting observations',
    subtitle: 'Fruit/seed reports',
    phenologyValue: PHENOLOGY_TERM_VALUES.fruiting
  },
  {
    key: 'any',
    title: 'Any phenophase',
    subtitle: 'All verifiable records',
    phenologyValue: null
  }
];

export const PANEL_ORDER = PANEL_CONFIG.map((panel) => panel.key);
export const DEFAULT_PHENOPHASE_VISIBILITY = {
  flowering: true,
  fruiting: true,
  any: true
};
