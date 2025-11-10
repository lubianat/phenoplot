import { DEFAULT_MAP_VIEW } from '../constants.js';
import { buildObservationUrl, labelForDayOfYear } from '../utils/observations.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const createColorFn = (stops = []) => {
  const sampleStops = stops.length ? stops : [{ t: 0, color: '#2563eb' }];
  return (doy) => {
    if (!Number.isFinite(doy)) return '#111827';
    const normalized = clamp((doy - 1) / 365, 0, 1);
    return gradientColor(sampleStops, normalized);
  };
};

export class SimpleOSMMap {
  constructor(container, options = {}) {
    this.container = container;
    this.tileSize = 256;
    this.minZoom = 1;
    this.maxZoom = 13;
    this.center = {
      lat: DEFAULT_MAP_VIEW.center[0],
      lon: DEFAULT_MAP_VIEW.center[1]
    };
    this.zoom = DEFAULT_MAP_VIEW.zoom;
    this.points = [];
    this.hitPoints = [];
    this.hoverPoint = null;
    this.selectedPointId = null;
    this.tileElements = new Map();
    this.state = null;
    this.hasInteracted = false;
    this.colorFn = createColorFn(options.colorStops);

    this.tileLayer = document.createElement('div');
    this.tileLayer.className = 'tile-layer';
    this.container.appendChild(this.tileLayer);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'marker-layer';
    this.container.appendChild(this.canvas);

    this.tooltip = document.createElement('div');
    this.tooltip.className = 'map-tooltip';
    this.tooltip.dataset.visible = 'false';
    this.container.appendChild(this.tooltip);

    this.popover = document.createElement('a');
    this.popover.className = 'map-popover';
    this.popover.target = '_blank';
    this.popover.rel = 'noopener noreferrer';
    this.popover.dataset.visible = 'false';
    this.popover.tabIndex = -1;
    this.popoverThumb = document.createElement('img');
    this.popoverThumb.className = 'map-popover__thumb';
    this.popoverThumb.alt = '';
    this.popoverInfo = document.createElement('div');
    this.popoverInfo.className = 'map-popover__info';
    this.popoverTaxon = document.createElement('div');
    this.popoverTaxon.className = 'map-popover__taxon';
    this.popoverObserver = document.createElement('div');
    this.popoverObserver.className = 'map-popover__observer';
    this.popoverDate = document.createElement('div');
    this.popoverDate.className = 'map-popover__date';
    this.popoverInfo.append(this.popoverTaxon, this.popoverObserver, this.popoverDate);
    this.popover.append(this.popoverThumb, this.popoverInfo);
    this.popover.addEventListener('pointerdown', (event) => event.stopPropagation());
    this.container.appendChild(this.popover);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.render());
      this.resizeObserver.observe(this.container);
    } else if (typeof window !== 'undefined' && window.addEventListener) {
      this.resizeHandler = () => this.render();
      window.addEventListener('resize', this.resizeHandler);
    }

    this.initInteractions();
    this.render();
  }

  destroy() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.resizeHandler && typeof window !== 'undefined') {
      window.removeEventListener('resize', this.resizeHandler);
    }
    this.clear();
    this.container.innerHTML = '';
  }

  setColorStops(stops = []) {
    this.colorFn = createColorFn(stops);
    this.renderMarkers();
  }

  setPoints(points = [], { fit = true } = {}) {
    this.points = Array.isArray(points) ? points : [];
    this.clearSelection();
    if (fit) {
      const bounds = computeBounds(this.points);
      this.fitBounds(bounds);
    }
    this.render();
  }

  clear() {
    this.points = [];
    this.hitPoints = [];
    this.hoverPoint = null;
    this.clearSelection();
    if (this.tooltip) this.tooltip.dataset.visible = 'false';
    this.container.classList.remove('has-hover');
    this.renderMarkers();
  }

  resetView() {
    this.center = {
      lat: DEFAULT_MAP_VIEW.center[0],
      lon: DEFAULT_MAP_VIEW.center[1]
    };
    this.zoom = DEFAULT_MAP_VIEW.zoom;
    this.render();
  }

  setView(center, zoom = this.zoom) {
    this.center = normalizeCenter(center);
    this.zoom = clamp(Math.round(zoom), this.minZoom, this.maxZoom);
    this.render();
  }

  fitBounds(bounds, padding = 32) {
    if (!bounds) {
      this.resetView();
      return;
    }
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    const north = clampLat(bounds.maxLat);
    const south = clampLat(bounds.minLat);
    const west = bounds.minLon;
    const east = bounds.maxLon;
    let targetZoom = this.minZoom;

    for (let zoom = this.maxZoom; zoom >= this.minZoom; zoom -= 1) {
      const nw = projectPoint(north, west, zoom);
      const se = projectPoint(south, east, zoom);
      const spanX = Math.abs(se.x - nw.x);
      const spanY = Math.abs(se.y - nw.y);
      if (spanX + padding * 2 <= width && spanY + padding * 2 <= height) {
        targetZoom = zoom;
        break;
      }
    }

    const centerLat = (north + south) / 2;
    const centerLon = normalizeLon((west + east) / 2);
    this.setView({ lat: centerLat, lon: centerLon }, targetZoom);
  }

  initInteractions() {
    let pointerId = null;
    let dragStart = null;
    let centerPxStart = null;
    let pointerMoved = false;

    this.container.addEventListener('pointerdown', (event) => {
      pointerId = event.pointerId;
      dragStart = { x: event.clientX, y: event.clientY };
      centerPxStart = projectPoint(this.center.lat, this.center.lon, this.zoom);
      this.container.setPointerCapture(pointerId);
      this.container.classList.add('is-panning');
      this.clearHover();
      pointerMoved = false;
      this.hasInteracted = true;
    });

    this.container.addEventListener('pointermove', (event) => {
      if (pointerId === null || event.pointerId !== pointerId || !dragStart) return;
      const dx = event.clientX - dragStart.x;
      const dy = event.clientY - dragStart.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) pointerMoved = true;
      const newCenterPx = {
        x: centerPxStart.x - dx,
        y: centerPxStart.y - dy
      };
      this.center = normalizeCenter(unprojectPoint(newCenterPx.x, newCenterPx.y, this.zoom));
      this.render();
    });

    const stopDrag = (event) => {
      if (event.pointerId !== pointerId) return;
      const wasPanning = pointerId !== null;
      pointerId = null;
      dragStart = null;
      centerPxStart = null;
      this.container.classList.remove('is-panning');
      try {
        this.container.releasePointerCapture(event.pointerId);
      } catch {
        /* noop */
      }
      if (!pointerMoved && wasPanning) {
        this.handleTap(event);
      }
    };

    ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => {
      this.container.addEventListener(type, stopDrag);
    });

    this.container.addEventListener('pointermove', (event) => {
      if (pointerId !== null) return;
      this.handleHover(event);
    });

    this.container.addEventListener('pointerout', () => {
      if (pointerId === null) this.clearHover();
    });

    this.container.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.hasInteracted = true;
        const delta = Math.sign(event.deltaY);
        const newZoom = clamp(this.zoom - delta, this.minZoom, this.maxZoom);
        if (newZoom !== this.zoom) {
          this.zoom = newZoom;
          this.render();
        }
      },
      { passive: false }
    );
  }

  render() {
    const state = this.computeState();
    this.state = state;
    this.updateTiles(state);
    this.renderMarkers(state);
  }

  computeState() {
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    const centerPx = projectPoint(this.center.lat, this.center.lon, this.zoom);
    const originX = centerPx.x - width / 2;
    const originY = centerPx.y - height / 2;
    return { width, height, centerPx, originX, originY };
  }

  updateTiles(state) {
    const { width, height, originX, originY } = state;
    const zoom = this.zoom;
    const tileSize = this.tileSize;
    const startX = Math.floor(originX / tileSize);
    const endX = Math.floor((originX + width) / tileSize);
    const startY = Math.floor(originY / tileSize);
    const endY = Math.floor((originY + height) / tileSize);
    const tilesToKeep = new Set();
    const maxIndex = 2 ** zoom;

    for (let tileY = startY; tileY <= endY; tileY += 1) {
      if (tileY < 0 || tileY >= maxIndex) continue;
      for (let tileX = startX; tileX <= endX; tileX += 1) {
        const wrappedX = wrapTileIndex(tileX, maxIndex);
        const key = `${zoom}:${tileX}:${tileY}`;
        tilesToKeep.add(key);
        let tile = this.tileElements.get(key);
        if (!tile) {
          tile = document.createElement('img');
          tile.className = 'osm-tile';
          tile.alt = '';
          tile.decoding = 'async';
          tile.loading = 'lazy';
          tile.src = `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${tileY}.png`;
          this.tileElements.set(key, tile);
          this.tileLayer.appendChild(tile);
        }
        const posX = Math.round(tileX * tileSize - originX);
        const posY = Math.round(tileY * tileSize - originY);
        tile.style.transform = `translate(${posX}px, ${posY}px)`;
      }
    }

    this.tileElements.forEach((tile, key) => {
      if (!tilesToKeep.has(key)) {
        tile.remove();
        this.tileElements.delete(key);
      }
    });
  }

  renderMarkers(state = this.state) {
    if (!state) return;
    this.hitPoints = [];
    const { width, height, originX, originY } = state;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const canvasWidth = Math.round(width * dpr);
    const canvasHeight = Math.round(height * dpr);
    if (this.canvas.width !== canvasWidth || this.canvas.height !== canvasHeight) {
      this.canvas.width = canvasWidth;
      this.canvas.height = canvasHeight;
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
    }
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    const colorFn = this.colorFn;
    this.points.forEach((point) => {
      const projected = projectPoint(point.lat, point.lon, this.zoom);
      const x = projected.x - originX;
      const y = projected.y - originY;
      if (x < -16 || y < -16 || x > width + 16 || y > height + 16) return;
      const isHover = this.hoverPoint && this.hoverPoint.id === point.id;
      const isSelected = this.selectedPointId && this.selectedPointId === point.id;
      const radius = isHover || isSelected ? 6 : 4;
      ctx.save();
      ctx.globalAlpha = isHover || isSelected ? 1 : 0.65;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = colorFn(point.doy);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = isHover ? 1.2 : 0.7;
      ctx.strokeStyle = isHover ? 'rgba(15, 23, 42, 0.8)' : 'rgba(15, 23, 42, 0.35)';
      ctx.stroke();
      if (isSelected && !isHover) {
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.stroke();
      }
      if (isHover) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
        ctx.stroke();
      }
      ctx.restore();
      this.hitPoints.push({ x, y, id: point.id, doy: point.doy, point });
    });
    ctx.restore();
    this.positionPopover();
  }

  handleTap(event) {
    if (!this.hitPoints.length) return;
    const rect = this.container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const target = this.hoverPoint ?? this.findClosestPoint(x, y, 12);
    if (target?.id) {
      const changed = this.selectedPointId !== target.id;
      this.selectedPointId = target.id;
      this.updatePopoverFromHit(target);
      if (changed) {
        this.renderMarkers();
      } else {
        this.positionPopover();
      }
    } else if (this.selectedPointId) {
      this.clearSelection();
      this.renderMarkers();
    }
  }

  handleHover(event) {
    if (!this.hitPoints.length) return;
    const rect = this.container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const closest = this.findClosestPoint(x, y);
    if (closest) {
      const changed = !this.hoverPoint || this.hoverPoint.id !== closest.id;
      this.hoverPoint = closest;
      this.updateTooltip(closest);
      this.container.classList.add('has-hover');
      if (changed) {
        this.renderMarkers();
      }
    } else if (this.hoverPoint) {
      this.clearHover();
    }
  }

  updateTooltip(point) {
    if (!this.tooltip || !point) return;
    this.tooltip.style.left = `${point.x}px`;
    this.tooltip.style.top = `${point.y}px`;
    this.tooltip.textContent = labelForDayOfYear(point.doy);
    this.tooltip.dataset.visible = 'true';
  }

  clearHover() {
    const hadHover = Boolean(this.hoverPoint);
    this.hoverPoint = null;
    if (hadHover) {
      this.renderMarkers();
    }
    if (this.tooltip) {
      this.tooltip.dataset.visible = 'false';
    }
    this.container.classList.remove('has-hover');
  }

  updatePopoverFromHit(hitPoint) {
    if (!this.popover || !hitPoint) return;
    const { x, y, point } = hitPoint;
    const href = point?.url || buildObservationUrl(point?.id);
    if (href) {
      this.popover.href = href;
    } else {
      this.popover.removeAttribute('href');
    }
    if (this.popoverThumb) {
      if (point?.photoUrl) {
        this.popoverThumb.hidden = false;
        if (this.popoverThumb.src !== point.photoUrl) {
          this.popoverThumb.src = point.photoUrl;
        }
      } else {
        this.popoverThumb.hidden = true;
        this.popoverThumb.removeAttribute('src');
      }
    }
    if (this.popoverObserver) {
      this.popoverObserver.textContent = point?.observerName || 'Unknown observer';
    }
    if (this.popoverDate) {
      const dateText = point?.fullDateLabel || labelForDayOfYear(point?.doy);
      this.popoverDate.textContent = dateText || 'Date unavailable';
    }
    if (this.popoverTaxon) {
      this.popoverTaxon.textContent = point?.taxonLabel || 'Unknown species';
    }
    this.popover.style.left = `${x}px`;
    this.popover.style.top = `${y}px`;
    this.popover.dataset.visible = 'true';
  }

  positionPopover() {
    if (!this.popover) return;
    if (!this.selectedPointId) {
      this.hidePopover();
      return;
    }
    const match = this.hitPoints.find((pt) => pt.id === this.selectedPointId);
    if (!match) {
      this.hidePopover();
      return;
    }
    this.updatePopoverFromHit(match);
  }

  hidePopover() {
    if (this.popover) {
      this.popover.dataset.visible = 'false';
    }
  }

  clearSelection() {
    this.selectedPointId = null;
    this.hidePopover();
  }

  findClosestPoint(x, y, threshold = 10) {
    let closest = null;
    let minDistSq = threshold * threshold;
    this.hitPoints.forEach((pt) => {
      const dx = pt.x - x;
      const dy = pt.y - y;
      const distSq = dx * dx + dy * dy;
      if (distSq <= minDistSq) {
        minDistSq = distSq;
        closest = pt;
      }
    });
    return closest;
  }
}

const projectPoint = (lat, lon, zoom) => {
  const tileSize = 256;
  const scale = tileSize * 2 ** zoom;
  const boundedLat = clampLat(lat);
  const phi = (boundedLat * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  const x = ((lon + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinPhi) / (1 - sinPhi)) / (4 * Math.PI)) * scale;
  return { x, y };
};

const unprojectPoint = (x, y, zoom) => {
  const tileSize = 256;
  const scale = tileSize * 2 ** zoom;
  const lon = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: clampLat(lat), lon: normalizeLon(lon) };
};

const wrapTileIndex = (x, max) => ((x % max) + max) % max;

const normalizeCenter = ({ lat = 0, lon = 0 }) => ({ lat: clampLat(lat), lon: normalizeLon(lon) });

const normalizeLon = (lon) => ((lon + 540) % 360) - 180;

const clampLat = (lat) => Math.max(-85, Math.min(85, lat));

const computeBounds = (points = []) => {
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

  if (!Number.isFinite(minLat) || !Number.isFinite(minLon)) return null;
  return {
    minLat,
    maxLat,
    minLon,
    maxLon
  };
};

const gradientColor = (stops, t) => {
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
};

const mixColors = (a, b, t) => {
  const start = hexToRgb(a);
  const end = hexToRgb(b);
  const r = Math.round(start.r + (end.r - start.r) * t);
  const g = Math.round(start.g + (end.g - start.g) * t);
  const bl = Math.round(start.b + (end.b - start.b) * t);
  return `rgb(${r}, ${g}, ${bl})`;
};

const hexToRgb = (hex) => {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean, 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255
  };
};
