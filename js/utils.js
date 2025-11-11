import { BASE_YEAR, MS_PER_DAY, MONTH_LABELS, MONTH_NAMES, COLOR_STOPS } from './constants.js';
import { t, formatNumber } from './i18n.js';

export const clamp = (value, min, max) => {
  const number = Number.isFinite(value) ? value : min;
  return Math.min(Math.max(number, min), max);
};

export function clampLat(lat) {
  return Math.max(-85, Math.min(85, lat));
}

export function normalizeLon(lon) {
  return ((lon + 540) % 360) - 180;
}

export function dayOfYear(month, day) {
  const date = Date.UTC(BASE_YEAR, month - 1, day);
  if (Number.isNaN(date)) return null;
  const start = Date.UTC(BASE_YEAR, 0, 0);
  return Math.round((date - start) / MS_PER_DAY);
}

export function labelForDayOfYear(doy) {
  if (!Number.isFinite(doy)) return t('dates.unknown');
  const base = Date.UTC(BASE_YEAR, 0, 0);
  const millis = base + doy * MS_PER_DAY;
  const date = new Date(millis);
  const monthIdx = date.getUTCMonth();
  const day = date.getUTCDate();
  const monthLabel = MONTH_LABELS[monthIdx] ?? '???';
  return `${monthLabel} ${day}`;
}

export function formatFullDate(details, fallback) {
  const year = details?.year;
  const month = details?.month;
  const day = details?.day;
  if (year && month && day) {
    const monthName = MONTH_NAMES[month - 1] || MONTH_LABELS[month - 1] || t('dates.month');
    return `${monthName} ${day}, ${year}`;
  }
  if (typeof fallback === 'string' && fallback.trim()) {
    return fallback;
  }
  return t('dates.unavailable');
}

export function getObserverLabel(user) {
  if (!user) return t('observer.unknown');
  if (typeof user.login === 'string' && user.login.trim()) return `@${user.login.trim()}`;
  if (typeof user.name === 'string' && user.name.trim()) return user.name.trim();
  return t('observer.unknown');
}

export function getPrimaryPhotoUrl(photos) {
  if (!Array.isArray(photos) || !photos.length) return null;
  const photo = photos.find((item) => item?.url) || photos[0];
  const url = photo?.url;
  if (!url) return null;
  return url.replace('square', 'medium');
}

export function buildObservationUrl(id) {
  if (!id) return null;
  return `https://www.inaturalist.org/observations/${id}`;
}

export function resolveTaxonInfo(taxon) {
  const scientificName = typeof taxon?.name === 'string' ? taxon.name : '';
  const commonName = typeof taxon?.preferred_common_name === 'string' ? taxon.preferred_common_name : '';
  let label = t('species.unknown');
  if (commonName && scientificName) {
    label = `${commonName} (${scientificName})`;
  } else if (scientificName) {
    label = scientificName;
  } else if (commonName) {
    label = commonName;
  }
  return { label, scientificName, commonName };
}

export function computeBounds(points) {
  if (!points.length) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  points.forEach((point) => {
    minLat = Math.min(minLat, point.lat);
    maxLat = Math.max(maxLat, point.lat);
    minLon = Math.min(minLon, point.lon);
    maxLon = Math.max(maxLon, point.lon);
  });

  const latSpan = Math.max(maxLat - minLat, 0.01);
  const lonSpan = Math.max(maxLon - minLon, 0.01);
  const latPad = Math.max(latSpan * 0.1, 0.2);
  const lonPad = Math.max(lonSpan * 0.1, 0.2);

  return {
    minLat: minLat - latPad,
    maxLat: maxLat + latPad,
    minLon: minLon - lonPad,
    maxLon: maxLon + lonPad,
  };
}

export function toPoints(observations) {
  const points = [];
  observations.forEach((obs) => {
    const id = obs?.id;
    const coords = obs?.geojson?.coordinates;
    if (!Array.isArray(coords) || coords.length !== 2) return;
    const [lon, lat] = coords;

    const details = obs?.observed_on_details || {};
    const month = details.month;
    const day = details.day;
    if (!month || !day) return;

    const doy = dayOfYear(month, day);
    if (!doy || !id) return;

    const observerName = getObserverLabel(obs?.user);
    const photoUrl = getPrimaryPhotoUrl(obs?.photos);
    const fullDateLabel = formatFullDate(details, obs?.observed_on);
    const url = buildObservationUrl(id);
    const taxonInfo = resolveTaxonInfo(obs?.taxon);

    points.push({
      id,
      lat,
      lon,
      doy,
      observerName,
      fullDateLabel,
      photoUrl,
      url,
      taxonLabel: taxonInfo.label,
      scientificName: taxonInfo.scientificName,
      commonName: taxonInfo.commonName,
    });
  });
  return points;
}

export function colorForDay(doy) {
  if (!Number.isFinite(doy)) return '#000';
  const normalized = clamp((doy - 1) / 365, 0, 1);
  return gradientColor(COLOR_STOPS, normalized);
}

function gradientColor(stops, t) {
  if (!stops.length) return '#000';
  const normalized = ((t % 1) + 1) % 1;

  for (let i = 0; i < stops.length - 1; i += 1) {
    const start = stops[i];
    const end = stops[i + 1];
    if (normalized >= start.t && normalized <= end.t) {
      const span = end.t - start.t || 1;
      const localT = (normalized - start.t) / span;
      return mixColors(start.color, end.color, localT);
    }
  }

  return stops[stops.length - 1].color;
}

function mixColors(a, b, t) {
  const start = hexToRgb(a);
  const end = hexToRgb(b);
  const r = Math.round(start.r + (end.r - start.r) * t);
  const g = Math.round(start.g + (end.g - start.g) * t);
  const bl = Math.round(start.b + (end.b - start.b) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean, 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  };
}

export function formatProgressMessage({ fetched, totalExpected }) {
  const safeFetched = Math.max(0, fetched || 0);
  const expected = totalExpected && totalExpected > 0 ? totalExpected : null;
  if (expected) {
    return t('progress.label', { fetched: formatNumber(safeFetched), total: formatNumber(expected) });
  }
  return t('progress.simple', { fetched: formatNumber(safeFetched) });
}

export function debounce(callback, delay) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => callback(...args), delay);
  };
}
