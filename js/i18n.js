const STORAGE_KEY = 'phenoplot-lang';
const DEFAULT_LANG = 'en';

export const SUPPORTED_LANGS = {
  en: { label: 'English', locales: ['en', 'en-us', 'en-gb'] },
  de: { label: 'Deutsch', locales: ['de', 'de-de', 'de-at', 'de-ch'] },
  pt: { label: 'Português', locales: ['pt', 'pt-br', 'pt-pt'] },
  es: { label: 'Español', locales: ['es', 'es-es', 'es-mx', 'es-ar'] },
  fr: { label: 'Français', locales: ['fr', 'fr-fr', 'fr-ca', 'fr-be'] },
};

const STRINGS = {
  en: {
    'app.description':
      'Plot iNaturalist observations by phenology. Compare flowering and fruiting records with a unified color scale that wraps around the calendar year.',
    'form.speciesLabel': 'Species (scientific name)',
    'form.placeLabel': 'Place (name or iNat place ID, optional)',
    'form.maxLabel': 'Max observations per panel',
    'form.maxHint': 'Clamped between 50 and 2,000 observations.',
    'form.examples': 'Examples:',
    'form.submit': 'Plot observations',
    'missing.label': 'Missing phenology records',
    'missing.link': 'View on iNat',
    'missing.hintIdle': 'Select a species suggestion to enable this link.',
    'missing.hintLoading': 'Checking iNaturalist…',
    'missing.hintPlace': 'Filters include the selected place.',
    'missing.hintGlobal': 'Filters apply globally.',
    'missing.hintError': 'Failed to load missing phenology count.',
    'legend.caption': 'Colors represent the day-of-year and loop seamlessly around the calendar.',
    'panels.flowering': 'Flowering',
    'panels.fruiting': 'Fruiting',
    'status.enterSpecies': 'Enter a species name to continue.',
    'status.selectSpeciesSuggestion': 'Select a species suggestion to continue.',
    'status.fetching': 'Fetching observations…',
    'status.noResults': 'No mappable observations were returned for those filters.',
    'status.loaded': 'Loaded {count} observations (max {max} per panel).',
    'status.errorGeneric': 'Something went wrong while contacting iNaturalist.',
    'panel.starting': 'Starting…',
    'panel.noObservations': 'No mapped observations.',
    'panel.failed': 'Failed to load.',
    'summary.panels': 'Panels: {list}',
    'summary.placeWorldwide': 'Place: Worldwide',
    'summary.placeNamed': 'Place: {place}',
    'count.label': '{count} obs',
    'count.outOf': '{count} obs out of {total}',
    'progress.label': '{fetched}/{total} obs',
    'progress.simple': '{fetched} obs',
    'language.label': 'Language',
    'language.auto': 'Auto (browser)',
    'language.option.en': 'English',
    'language.option.de': 'Deutsch',
    'language.option.pt': 'Português',
    'language.option.es': 'Español',
    'language.option.fr': 'Français',
    'examples.aria1': 'Example 1: Pyrostegia venusta',
    'examples.aria2': 'Example 2: Ceiba speciosa',
    'examples.aria3': 'Example 3: Jacaranda mimosifolia',
    'footer.source': 'Source code on GitHub',
    'footer.made': 'Made by',
    'footer.openSource': 'Open source at',
    'footer.data': 'Data from',
    'attribution.osm': 'Map data © OpenStreetMap contributors.',
    'dates.unknown': 'Unknown date',
    'dates.unavailable': 'Date unavailable',
    'dates.month': 'Month',
    'observer.unknown': 'Unknown observer',
    'species.unknown': 'Unknown species',
  },
  de: {
    'app.description':
      'Visualisiere iNaturalist-Beobachtungen nach Phänologie. Vergleiche Blüh- und Fruchtphasen mit einer Farbskala, die das gesamte Jahr abbildet.',
    'form.speciesLabel': 'Art (wissenschaftlicher Name)',
    'form.placeLabel': 'Ort (Name oder iNat place ID, optional)',
    'form.maxLabel': 'Max. Beobachtungen pro Panel',
    'form.maxHint': 'Begrenzt auf 50 bis 2.000 Beobachtungen.',
    'form.examples': 'Beispiele:',
    'form.submit': 'Beobachtungen anzeigen',
    'missing.label': 'Fehlende Phänologie-Einträge',
    'missing.link': 'Auf iNat öffnen',
    'missing.hintIdle': 'Wähle eine Art aus den Vorschlägen, um diesen Link zu aktivieren.',
    'missing.hintLoading': 'iNaturalist wird abgefragt…',
    'missing.hintPlace': 'Filter umfassen den ausgewählten Ort.',
    'missing.hintGlobal': 'Filter gelten weltweit.',
    'missing.hintError': 'Anzahl der fehlenden Phänologie konnte nicht geladen werden.',
    'legend.caption': 'Farben stehen für den Tag im Jahr und verlaufen nahtlos über den Kalender.',
    'panels.flowering': 'Blühend',
    'panels.fruiting': 'Fruchtend',
    'status.enterSpecies': 'Bitte eine Art angeben.',
    'status.selectSpeciesSuggestion': 'Bitte eine Art aus den Vorschlägen auswählen, um fortzufahren.',
    'status.fetching': 'Beobachtungen werden geladen…',
    'status.noResults': 'Keine kartierbaren Beobachtungen für diese Filter.',
    'status.loaded': '{count} Beobachtungen geladen (max. {max} pro Panel).',
    'status.errorGeneric': 'Beim Kontakt zu iNaturalist ist ein Fehler aufgetreten.',
    'panel.starting': 'Startet…',
    'panel.noObservations': 'Keine kartierbaren Beobachtungen.',
    'panel.failed': 'Laden fehlgeschlagen.',
    'summary.panels': 'Ansichten: {list}',
    'summary.placeWorldwide': 'Ort: Weltweit',
    'summary.placeNamed': 'Ort: {place}',
    'count.label': '{count} Beob.',
    'count.outOf': '{count} von {total} Beob.',
    'progress.label': '{fetched}/{total} Beob.',
    'progress.simple': '{fetched} Beob.',
    'language.label': 'Sprache',
    'language.auto': 'Automatisch (Browser)',
    'language.option.en': 'English',
    'language.option.de': 'Deutsch',
    'language.option.pt': 'Português',
    'language.option.es': 'Español',
    'language.option.fr': 'Français',
    'examples.aria1': 'Beispiel 1: Pyrostegia venusta',
    'examples.aria2': 'Beispiel 2: Ceiba speciosa',
    'examples.aria3': 'Beispiel 3: Jacaranda mimosifolia',
    'footer.source': 'Quellcode auf GitHub',
    'footer.made': 'Erstellt von',
    'footer.openSource': 'Open Source auf',
    'footer.data': 'Daten von',
    'attribution.osm': 'Kartendaten © OpenStreetMap-Mitwirkende.',
    'dates.unknown': 'Unbekanntes Datum',
    'dates.unavailable': 'Datum nicht verfügbar',
    'dates.month': 'Monat',
    'observer.unknown': 'Unbekannter Beobachter',
    'species.unknown': 'Unbekannte Art',
  },
  pt: {
    'app.description':
      'Trace observações do iNaturalist por fenologia. Compare registros de floração e frutificação com uma única escala de cores que percorre todo o ano.',
    'form.speciesLabel': 'Espécie (nome científico)',
    'form.placeLabel': 'Local (nome ou iNat place ID, opcional)',
    'form.maxLabel': 'Máx. observações por painel',
    'form.maxHint': 'Limitado entre 50 e 2.000 observações.',
    'form.examples': 'Exemplos:',
    'form.submit': 'Plotar observações',
    'missing.label': 'Registros sem fenologia',
    'missing.link': 'Ver no iNat',
    'missing.hintIdle': 'Selecione uma espécie sugerida para ativar este link.',
    'missing.hintLoading': 'Consultando o iNaturalist…',
    'missing.hintPlace': 'Filtros incluem o local selecionado.',
    'missing.hintGlobal': 'Filtros aplicados globalmente.',
    'missing.hintError': 'Não foi possível carregar o total sem fenologia.',
    'legend.caption': 'As cores representam o dia do ano e percorrem o calendário de forma contínua.',
    'panels.flowering': 'Florada',
    'panels.fruiting': 'Frutificação',
    'status.enterSpecies': 'Informe uma espécie para continuar.',
    'status.selectSpeciesSuggestion': 'Selecione uma espécie sugerida para continuar.',
    'status.fetching': 'Buscando observações…',
    'status.noResults': 'Nenhuma observação mapeável para esses filtros.',
    'status.loaded': '{count} observações carregadas (máx. {max} por painel).',
    'status.errorGeneric': 'Algo deu errado ao contatar o iNaturalist.',
    'panel.starting': 'Iniciando…',
    'panel.noObservations': 'Nenhuma observação mapeável.',
    'panel.failed': 'Falha ao carregar.',
    'summary.panels': 'Painéis: {list}',
    'summary.placeWorldwide': 'Local: Mundo inteiro',
    'summary.placeNamed': 'Local: {place}',
    'count.label': '{count} obs',
    'count.outOf': '{count} obs de {total}',
    'progress.label': '{fetched}/{total} obs',
    'progress.simple': '{fetched} obs',
    'language.label': 'Idioma',
    'language.auto': 'Automático (navegador)',
    'language.option.en': 'English',
    'language.option.de': 'Deutsch',
    'language.option.pt': 'Português',
    'language.option.es': 'Español',
    'language.option.fr': 'Français',
    'examples.aria1': 'Exemplo 1: Pyrostegia venusta',
    'examples.aria2': 'Exemplo 2: Ceiba speciosa',
    'examples.aria3': 'Exemplo 3: Jacaranda mimosifolia',
    'footer.source': 'Código-fonte no GitHub',
    'footer.made': 'Feito por',
    'footer.openSource': 'Código aberto em',
    'footer.data': 'Dados de',
    'attribution.osm': 'Dados do mapa © colaboradores do OpenStreetMap.',
    'dates.unknown': 'Data desconhecida',
    'dates.unavailable': 'Data indisponível',
    'dates.month': 'Mês',
    'observer.unknown': 'Observador desconhecido',
    'species.unknown': 'Espécie desconhecida',
  },
  es: {
    'app.description':
      'Grafica observaciones de iNaturalist por fenología. Compara registros de floración y fructificación con una escala de color que recorre todo el año.',
    'form.speciesLabel': 'Especie (nombre científico)',
    'form.placeLabel': 'Lugar (nombre o iNat place ID, opcional)',
    'form.maxLabel': 'Máx. observaciones por panel',
    'form.maxHint': 'Limitado entre 50 y 2.000 observaciones.',
    'form.examples': 'Ejemplos:',
    'form.submit': 'Graficar observaciones',
    'missing.label': 'Registros sin fenología',
    'missing.link': 'Ver en iNat',
    'missing.hintIdle': 'Selecciona una especie sugerida para activar este enlace.',
    'missing.hintLoading': 'Consultando iNaturalist…',
    'missing.hintPlace': 'Los filtros incluyen el lugar seleccionado.',
    'missing.hintGlobal': 'Filtros aplicados en todo el mundo.',
    'missing.hintError': 'No se pudo cargar el total sin fenología.',
    'legend.caption': 'Los colores representan el día del año y recorren el calendario de forma continua.',
    'panels.flowering': 'Floración',
    'panels.fruiting': 'Fructificación',
    'status.enterSpecies': 'Ingresa una especie para continuar.',
    'status.selectSpeciesSuggestion': 'Selecciona una especie sugerida para continuar.',
    'status.fetching': 'Obteniendo observaciones…',
    'status.noResults': 'No se devolvieron observaciones mapeables para esos filtros.',
    'status.loaded': '{count} observaciones cargadas (máx. {max} por panel).',
    'status.errorGeneric': 'Ocurrió un error al contactar iNaturalist.',
    'panel.starting': 'Iniciando…',
    'panel.noObservations': 'Sin observaciones mapeables.',
    'panel.failed': 'Error al cargar.',
    'summary.panels': 'Paneles: {list}',
    'summary.placeWorldwide': 'Lugar: Global',
    'summary.placeNamed': 'Lugar: {place}',
    'count.label': '{count} obs.',
    'count.outOf': '{count} obs. de {total}',
    'progress.label': '{fetched}/{total} obs.',
    'progress.simple': '{fetched} obs.',
    'language.label': 'Idioma',
    'language.auto': 'Automático (navegador)',
    'language.option.en': 'English',
    'language.option.de': 'Deutsch',
    'language.option.pt': 'Português',
    'language.option.es': 'Español',
    'language.option.fr': 'Français',
    'examples.aria1': 'Ejemplo 1: Pyrostegia venusta',
    'examples.aria2': 'Ejemplo 2: Ceiba speciosa',
    'examples.aria3': 'Ejemplo 3: Jacaranda mimosifolia',
    'footer.source': 'Código fuente en GitHub',
    'footer.made': 'Hecho por',
    'footer.openSource': 'Código abierto en',
    'footer.data': 'Datos de',
    'attribution.osm': 'Datos del mapa © colaboradores de OpenStreetMap.',
    'dates.unknown': 'Fecha desconocida',
    'dates.unavailable': 'Fecha no disponible',
    'dates.month': 'Mes',
    'observer.unknown': 'Observador desconocido',
    'species.unknown': 'Especie desconocida',
  },
  fr: {
    'app.description':
      'Tracez les observations iNaturalist par phénologie. Comparez les enregistrements de floraison et de fructification avec une palette circulaire couvrant toute l’année.',
    'form.speciesLabel': 'Espèce (nom scientifique)',
    'form.placeLabel': 'Lieu (nom ou iNat place ID, optionnel)',
    'form.maxLabel': 'Max. d’observations par panneau',
    'form.maxHint': 'Limité entre 50 et 2 000 observations.',
    'form.examples': 'Exemples :',
    'form.submit': 'Tracer les observations',
    'missing.label': 'Observations sans phénologie',
    'missing.link': 'Voir sur iNat',
    'missing.hintIdle': 'Choisissez une espèce proposée pour activer ce lien.',
    'missing.hintLoading': 'Consultation d’iNaturalist…',
    'missing.hintPlace': 'Les filtres incluent le lieu sélectionné.',
    'missing.hintGlobal': 'Filtres appliqués à l’échelle mondiale.',
    'missing.hintError': 'Impossible de charger le total sans phénologie.',
    'legend.caption': 'Les couleurs représentent le jour de l’année et bouclent sans rupture sur le calendrier.',
    'panels.flowering': 'Floraison',
    'panels.fruiting': 'Fructification',
    'status.enterSpecies': 'Indiquez une espèce pour continuer.',
    'status.selectSpeciesSuggestion': 'Sélectionnez une espèce proposée pour continuer.',
    'status.fetching': 'Chargement des observations…',
    'status.noResults': 'Aucune observation cartographiée pour ces filtres.',
    'status.loaded': '{count} observations chargées (max {max} par panneau).',
    'status.errorGeneric': 'Une erreur s’est produite lors du contact avec iNaturalist.',
    'panel.starting': 'Démarrage…',
    'panel.noObservations': 'Aucune observation cartographiée.',
    'panel.failed': 'Échec du chargement.',
    'summary.panels': 'Panneaux : {list}',
    'summary.placeWorldwide': 'Lieu : Monde entier',
    'summary.placeNamed': 'Lieu : {place}',
    'count.label': '{count} obs.',
    'count.outOf': '{count} obs. sur {total}',
    'progress.label': '{fetched}/{total} obs.',
    'progress.simple': '{fetched} obs.',
    'language.label': 'Langue',
    'language.auto': 'Auto (navigateur)',
    'language.option.en': 'English',
    'language.option.de': 'Deutsch',
    'language.option.pt': 'Português',
    'language.option.es': 'Español',
    'language.option.fr': 'Français',
    'examples.aria1': 'Exemple 1 : Pyrostegia venusta',
    'examples.aria2': 'Exemple 2 : Ceiba speciosa',
    'examples.aria3': 'Exemple 3 : Jacaranda mimosifolia',
    'footer.source': 'Code source sur GitHub',
    'footer.made': 'Réalisé par',
    'footer.openSource': 'Code open source sur',
    'footer.data': 'Données de',
    'attribution.osm': 'Données cartographiques © contributeurs OpenStreetMap.',
    'dates.unknown': 'Date inconnue',
    'dates.unavailable': 'Date indisponible',
    'dates.month': 'Mois',
    'observer.unknown': 'Observateur inconnu',
    'species.unknown': 'Espèce inconnue',
  },
};

let languagePreference = loadStoredPreference();
let currentLang = resolveLanguage(languagePreference);

function loadStoredPreference() {
  if (typeof window === 'undefined') return 'auto';
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value && (value === 'auto' || SUPPORTED_LANGS[value])) {
      return value;
    }
  } catch (error) {
    console.warn('Unable to read language preference', error);
  }
  return 'auto';
}

function savePreference(value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch (error) {
    console.warn('Unable to persist language preference', error);
  }
}

function normalizeLangCode(code) {
  if (!code) return null;
  const normalized = code.trim().toLowerCase();
  if (SUPPORTED_LANGS[normalized]) return normalized;
  const base = normalized.split('-')[0];
  if (SUPPORTED_LANGS[base]) return base;
  return null;
}

function detectNavigatorLanguage() {
  if (typeof navigator === 'undefined') return DEFAULT_LANG;
  const candidates = Array.from(navigator.languages || []).concat(navigator.language || []);
  for (const candidate of candidates) {
    const match = normalizeLangCode(candidate);
    if (match) return match;
  }
  return DEFAULT_LANG;
}

function resolveLanguage(preference) {
  if (preference && preference !== 'auto') {
    const match = normalizeLangCode(preference);
    if (match) return match;
  }
  return detectNavigatorLanguage();
}

function normalizePreference(preference) {
  if (!preference || preference === 'auto') return 'auto';
  const match = normalizeLangCode(preference);
  return match || 'auto';
}

export function getLanguagePreference() {
  return languagePreference;
}

export function getCurrentLanguage() {
  return currentLang;
}

export function setLanguagePreference(preference) {
  const normalizedPref = normalizePreference(preference);
  const nextLang = resolveLanguage(normalizedPref);
  const hasChanged = languagePreference !== normalizedPref || currentLang !== nextLang;
  languagePreference = normalizedPref;
  currentLang = nextLang;
  savePreference(languagePreference);
  return hasChanged ? currentLang : currentLang;
}

function getTranslation(lang, key) {
  return STRINGS[lang]?.[key];
}

export function t(key, vars = {}, lang = currentLang) {
  const template = getTranslation(lang, key) ?? getTranslation(DEFAULT_LANG, key) ?? key;
  return template.replace(/\{(\w+)\}/g, (_, token) => (vars[token] ?? ''));
}

export function applyTranslations(root = typeof document !== 'undefined' ? document : null) {
  if (!root) return;
  const elements = root.querySelectorAll('[data-i18n]');
  elements.forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (!key) return;
    const attr = el.getAttribute('data-i18n-attr');
    const value = t(key);
    if (attr) {
      el.setAttribute(attr, value);
    } else {
      el.textContent = value;
    }
  });
}

export function formatNumber(value, lang = currentLang) {
  if (!Number.isFinite(value)) return '';
  try {
    return new Intl.NumberFormat(lang).format(value);
  } catch {
    return value.toString();
  }
}
