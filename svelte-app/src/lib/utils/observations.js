import {
  BASE_YEAR,
  MS_PER_DAY,
  MONTH_LABELS,
  MONTH_NAMES
} from '../constants.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const dayOfYear = (month, day) => {
  if (!Number.isFinite(month) || !Number.isFinite(day)) return null;
  const date = Date.UTC(BASE_YEAR, month - 1, day);
  if (Number.isNaN(date)) return null;
  const start = Date.UTC(BASE_YEAR, 0, 0);
  return Math.round((date - start) / MS_PER_DAY);
};

export const dayOfYearFromDate = (dateString) => {
  if (!dateString) return null;
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return null;
  return dayOfYear(parsed.getUTCMonth() + 1, parsed.getUTCDate());
};

export const labelForDayOfYear = (doy) => {
  if (!Number.isFinite(doy)) return 'Unknown date';
  const base = Date.UTC(BASE_YEAR, 0, 0);
  const millis = base + doy * MS_PER_DAY;
  const date = new Date(millis);
  const monthIdx = clamp(date.getUTCMonth(), 0, MONTH_LABELS.length - 1);
  const day = date.getUTCDate();
  const monthLabel = MONTH_LABELS[monthIdx] ?? '???';
  return `${monthLabel} ${day}`;
};

export const formatFullDate = (details, fallback) => {
  const year = details?.year;
  const month = details?.month;
  const day = details?.day;
  if (year && month && day) {
    const monthName = MONTH_NAMES[month - 1] || MONTH_LABELS[month - 1] || 'Month';
    return `${monthName} ${day}, ${year}`;
  }
  if (typeof fallback === 'string' && fallback.trim()) {
    return fallback;
  }
  return 'Date unavailable';
};

export const getObserverLabel = (user) => {
  if (!user) return 'Unknown observer';
  if (typeof user.login === 'string' && user.login.trim()) return `@${user.login.trim()}`;
  if (typeof user.name === 'string' && user.name.trim()) return user.name.trim();
  return 'Unknown observer';
};

export const getPrimaryPhotoUrl = (photos) => {
  if (!Array.isArray(photos) || !photos.length) return null;
  const photo = photos.find((item) => item?.url) || photos[0];
  const url = photo?.url;
  if (!url) return null;
  return url.replace('square', 'medium');
};

export const buildObservationUrl = (id) => {
  if (!id) return null;
  return `https://www.inaturalist.org/observations/${id}`;
};

export const resolveTaxonInfo = (taxon) => {
  const scientificName = typeof taxon?.name === 'string' ? taxon.name : '';
  const commonName =
    typeof taxon?.preferred_common_name === 'string' ? taxon.preferred_common_name : '';
  let label = 'Unknown species';
  if (commonName && scientificName) {
    label = `${commonName} (${scientificName})`;
  } else if (scientificName) {
    label = scientificName;
  } else if (commonName) {
    label = commonName;
  }
  return { label, scientificName, commonName };
};

export const observationToPoint = (observation) => {
  if (!observation) return null;
  const coords = observation.geojson?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const [lon, lat] = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const details = observation.observed_on_details;
  const doy =
    dayOfYear(details?.month, details?.day) ?? dayOfYearFromDate(observation.observed_on) ?? null;
  const observerName = getObserverLabel(observation.user);
  const fullDateLabel = formatFullDate(details, observation.observed_on);
  const photoUrl = getPrimaryPhotoUrl(observation.photos);
  const taxonInfo = resolveTaxonInfo(observation.taxon);
  return {
    id: observation.id,
    lat,
    lon,
    doy,
    observerName,
    fullDateLabel,
    photoUrl,
    url: buildObservationUrl(observation.id),
    taxonLabel: taxonInfo.label,
    taxon: taxonInfo,
    raw: observation
  };
};

export const toMapPoints = (observations = []) =>
  observations.map(observationToPoint).filter(Boolean);
