import { DEFAULT_MAP_VIEW } from './constants.js';
import {
  clamp,
  clampLat,
  normalizeLon,
  colorForDay,
  labelForDayOfYear,
  buildObservationUrl,
} from './utils.js';

export class SimpleMap {
  constructor(container) {
    this.container = container;
    this.tileSize = 256;
    this.minZoom = 1;
    this.maxZoom = 13;
    this.center = toCenter(DEFAULT_MAP_VIEW.center);
    this.zoom = DEFAULT_MAP_VIEW.zoom;
    this.points = [];
    this.hitPoints = [];
    this.hoverPoint = null;
    this.selectedPointId = null;
    this.tileElements = new Map();
    this.activePointers = new Map();
    this.dragState = null;
    this.pinchState = null;
    this.pinchPreventTap = false;
    this.state = null;
    this.resizeObserver = null;
    this.resizeFrame = null;
    this.handleWindowResize = () => this.requestRender();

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

    this.bindEvents();
    this.render();
    this.observeResize();
  }

  bindEvents() {
    this.container.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      this.container.setPointerCapture(event.pointerId);
      this.activePointers.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });
      if (this.activePointers.size === 1 && !this.pinchState) {
        this.startDrag(event);
      } else if (this.activePointers.size === 2) {
        this.startPinch();
      }
      this.clearHover();
    });

    this.container.addEventListener('pointermove', (event) => {
      if (this.activePointers.has(event.pointerId)) {
        this.activePointers.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });
      }

      if (this.pinchState) {
        this.handlePinchMove();
        return;
      }

      if (this.dragState && event.pointerId === this.dragState.pointerId) {
        this.handleDragMove(event);
        return;
      }

      if (!this.activePointers.size) {
        this.handleHover(event);
      }
    });

    const handlePointerEnd = (event) => {
      if (this.activePointers.has(event.pointerId)) {
        this.activePointers.delete(event.pointerId);
        try {
          this.container.releasePointerCapture(event.pointerId);
        } catch (error) {
          /* no-op */
        }
      }

      if (this.pinchState && this.activePointers.size < 2) {
        this.endPinch();
        if (this.activePointers.size === 1) {
          this.resumeDragFromRemainingPointer();
        }
      }

      if (this.dragState && event.pointerId === this.dragState.pointerId) {
        const moved = this.dragState.moved;
        this.dragState = null;
        this.container.classList.remove('is-panning');
        if (!moved && !this.pinchPreventTap) {
          this.handleTap(event);
        }
      }

      if (!this.activePointers.size) {
        this.pinchPreventTap = false;
        if (!this.pinchState) {
          this.clearHover();
        }
      }
    };

    ['pointerup', 'pointercancel'].forEach((type) => {
      this.container.addEventListener(type, handlePointerEnd);
    });

    this.container.addEventListener('pointerleave', (event) => {
      if (this.activePointers.has(event.pointerId)) {
        handlePointerEnd(event);
      } else if (!this.activePointers.size) {
        this.clearHover();
      }
    });

    this.container.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const delta = Math.sign(event.deltaY);
        const nextZoom = clamp(this.zoom - delta, this.minZoom, this.maxZoom);
        if (nextZoom === this.zoom) return;
        const rect = this.container.getBoundingClientRect();
        const offsetX = event.clientX - rect.left;
        const offsetY = event.clientY - rect.top;
        this.zoomAroundPoint(nextZoom, offsetX, offsetY);
      },
      { passive: false }
    );
  }

  startDrag(event) {
    this.dragState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
    };
    this.container.classList.add('is-panning');
  }

  handleDragMove(event) {
    if (!this.dragState || event.pointerId !== this.dragState.pointerId) return;
    const dx = event.clientX - this.dragState.lastX;
    const dy = event.clientY - this.dragState.lastY;
    if (!dx && !dy) return;
    const totalDx = event.clientX - this.dragState.startX;
    const totalDy = event.clientY - this.dragState.startY;
    if (!this.dragState.moved && (Math.abs(totalDx) > 2 || Math.abs(totalDy) > 2)) {
      this.dragState.moved = true;
    }
    this.dragState.lastX = event.clientX;
    this.dragState.lastY = event.clientY;
    this.panByPixels(dx, dy);
  }

  startPinch() {
    const [first, second] = this.getPointerOffsets(2);
    if (!first || !second) return;
    const distance = Math.hypot(first.x - second.x, first.y - second.y);
    if (!Number.isFinite(distance) || distance <= 0) return;
    const midpoint = {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
    };
    this.pinchState = {
      startDistance: distance,
      baseZoom: this.zoom,
      lastMidpoint: midpoint,
    };
    this.pinchPreventTap = true;
    this.dragState = null;
    this.container.classList.remove('is-panning');
  }

  handlePinchMove() {
    if (!this.pinchState || this.activePointers.size < 2) return;
    const [first, second] = this.getPointerOffsets(2);
    if (!first || !second) return;
    const midpoint = {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
    };
    const distance = Math.hypot(first.x - second.x, first.y - second.y);
    if (!Number.isFinite(distance) || distance <= 0) return;

    let needsRender = false;
    const deltaX = midpoint.x - this.pinchState.lastMidpoint.x;
    const deltaY = midpoint.y - this.pinchState.lastMidpoint.y;
    if (Math.abs(deltaX) > 0.5 || Math.abs(deltaY) > 0.5) {
      if (this.panByPixels(deltaX, deltaY, { skipRender: true })) {
        needsRender = true;
      }
    }
    this.pinchState.lastMidpoint = midpoint;

    const distanceRatio = distance / this.pinchState.startDistance;
    if (distanceRatio > 0) {
      const deltaZoom = Math.log(distanceRatio) / Math.LN2;
      const targetZoom = this.pinchState.baseZoom + deltaZoom;
      const zoomChanged = this.zoomAroundPoint(targetZoom, midpoint.x, midpoint.y, {
        skipRender: true,
      });
      if (zoomChanged) {
        this.pinchState.baseZoom = this.zoom;
        this.pinchState.startDistance = distance;
        needsRender = true;
      }
    }

    if (needsRender) {
      this.render();
    } else if (this.selectedPointId) {
      this.positionPopover();
    }
  }

  endPinch() {
    if (!this.pinchState) return;
    this.pinchState = null;
  }

  resumeDragFromRemainingPointer() {
    if (this.activePointers.size !== 1) return;
    const iterator = this.activePointers.entries().next();
    if (iterator.done) return;
    const [pointerId, pointer] = iterator.value;
    this.dragState = {
      pointerId,
      startX: pointer.clientX,
      startY: pointer.clientY,
      lastX: pointer.clientX,
      lastY: pointer.clientY,
      moved: true,
    };
    this.container.classList.add('is-panning');
  }

  getPointerOffsets(limit = 2) {
    const rect = this.container.getBoundingClientRect();
    const positions = [];
    for (const [, pointer] of this.activePointers) {
      positions.push({
        x: pointer.clientX - rect.left,
        y: pointer.clientY - rect.top,
      });
      if (positions.length === limit) break;
    }
    return positions;
  }

  observeResize() {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.requestRender());
      this.resizeObserver.observe(this.container);
    } else if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.handleWindowResize);
    }
  }

  requestRender() {
    if (this.resizeFrame) return;
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame === 'undefined') {
      this.resizeFrame = null;
      this.render();
      return;
    }
    this.resizeFrame = window.requestAnimationFrame(() => {
      this.resizeFrame = null;
      this.render();
    });
  }

  setPoints(points) {
    this.points = Array.isArray(points) ? points : [];
    this.hoverPoint = null;
    this.selectedPointId = null;
    this.hideTooltip();
    this.hidePopover();
    this.container.classList.remove('has-hover');
    this.render();
  }

  clear() {
    this.points = [];
    this.hitPoints = [];
    this.hoverPoint = null;
    this.selectedPointId = null;
    this.hideTooltip();
    this.hidePopover();
    this.container.classList.remove('has-hover');
    this.render();
  }

  resetView() {
    this.center = toCenter(DEFAULT_MAP_VIEW.center);
    this.zoom = DEFAULT_MAP_VIEW.zoom;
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

  setView(center, zoom = this.zoom) {
    this.center = normalizeCenter(center);
    this.zoom = clamp(Math.round(zoom), this.minZoom, this.maxZoom);
    this.render();
  }

  panByPixels(dx, dy, { skipRender = false } = {}) {
    if (!dx && !dy) return false;
    const centerPx = projectPoint(this.center.lat, this.center.lon, this.zoom);
    const newCenterPx = {
      x: centerPx.x - dx,
      y: centerPx.y - dy,
    };
    this.center = normalizeCenter(unprojectPoint(newCenterPx.x, newCenterPx.y, this.zoom));
    if (!skipRender) {
      this.render();
    }
    return true;
  }

  zoomAroundPoint(targetZoom, offsetX, offsetY, { skipRender = false } = {}) {
    const nextZoom = clamp(Math.round(targetZoom), this.minZoom, this.maxZoom);
    if (nextZoom === this.zoom) return false;
    const state = this.state || this.computeState();
    const focusPoint = {
      x: state.originX + offsetX,
      y: state.originY + offsetY,
    };
    const focusLatLng = unprojectPoint(focusPoint.x, focusPoint.y, this.zoom);
    this.zoom = nextZoom;
    const focusPxNew = projectPoint(focusLatLng.lat, focusLatLng.lon, this.zoom);
    const newOriginX = focusPxNew.x - offsetX;
    const newOriginY = focusPxNew.y - offsetY;
    const newCenterPx = {
      x: newOriginX + state.width / 2,
      y: newOriginY + state.height / 2,
    };
    this.center = normalizeCenter(unprojectPoint(newCenterPx.x, newCenterPx.y, this.zoom));
    if (!skipRender) {
      this.render();
    }
    return true;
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
      ctx.fillStyle = colorForDay(point.doy);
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
    if (!this.hitPoints.length) {
      this.selectedPointId = null;
      this.hidePopover();
      return;
    }
    const rect = this.container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const target = this.hoverPoint ?? this.findClosestPoint(x, y, 12);
    if (target?.id) {
      const changed = this.selectedPointId !== target.id;
      this.selectedPointId = target.id;
      this.updatePopover(target);
      if (changed) {
        this.renderMarkers();
      } else {
        this.positionPopover();
      }
    } else if (this.selectedPointId) {
      this.selectedPointId = null;
      this.hidePopover();
      this.renderMarkers();
    }
  }

  handleHover(event) {
    if (!this.hitPoints.length) {
      this.clearHover();
      return;
    }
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
    } else {
      this.clearHover();
    }
  }

  updateTooltip(hitPoint) {
    if (!this.tooltip || !hitPoint) return;
    this.tooltip.style.left = `${hitPoint.x}px`;
    this.tooltip.style.top = `${hitPoint.y}px`;
    this.tooltip.textContent = labelForDayOfYear(hitPoint.doy);
    this.tooltip.dataset.visible = 'true';
  }

  hideTooltip() {
    if (this.tooltip) {
      this.tooltip.dataset.visible = 'false';
    }
  }

  clearHover() {
    const hadHover = Boolean(this.hoverPoint);
    this.hoverPoint = null;
    if (hadHover) {
      this.renderMarkers();
    }
    this.container.classList.remove('has-hover');
    this.hideTooltip();
  }

  updatePopover(hitPoint) {
    if (!this.popover || !hitPoint) {
      this.hidePopover();
      return;
    }
    const { x, y, point } = hitPoint;
    const href = point?.url || buildObservationUrl(point?.id);
    if (href) {
      this.popover.href = href;
    } else {
      this.popover.removeAttribute('href');
    }
    if (point?.photoUrl) {
      this.popoverThumb.hidden = false;
      if (this.popoverThumb.src !== point.photoUrl) {
        this.popoverThumb.src = point.photoUrl;
      }
    } else {
      this.popoverThumb.hidden = true;
      this.popoverThumb.removeAttribute('src');
    }
    this.popoverTaxon.textContent = point?.taxonLabel || 'Unknown species';
    this.popoverObserver.textContent = point?.observerName || 'Unknown observer';
    this.popoverDate.textContent = point?.fullDateLabel || labelForDayOfYear(point?.doy);
    this.popover.style.left = `${x}px`;
    this.popover.style.top = `${y}px`;
    this.popover.dataset.visible = 'true';
  }

  hidePopover() {
    if (this.popover) {
      this.popover.dataset.visible = 'false';
    }
  }

  positionPopover() {
    if (!this.selectedPointId) {
      this.hidePopover();
      return;
    }
    const match = this.hitPoints.find((pt) => pt.id === this.selectedPointId);
    if (!match) {
      this.hidePopover();
      return;
    }
    this.updatePopover(match);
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

function projectPoint(lat, lon, zoom) {
  const tileSize = 256;
  const scale = tileSize * 2 ** zoom;
  const boundedLat = clampLat(lat);
  const phi = (boundedLat * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  const x = ((lon + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinPhi) / (1 - sinPhi)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function unprojectPoint(x, y, zoom) {
  const tileSize = 256;
  const scale = tileSize * 2 ** zoom;
  const lon = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: clampLat(lat), lon: normalizeLon(lon) };
}

function wrapTileIndex(x, max) {
  return ((x % max) + max) % max;
}

function normalizeCenter({ lat = 0, lon = 0 }) {
  return { lat: clampLat(lat), lon: normalizeLon(lon) };
}

function toCenter([lat, lon]) {
  return { lat: clampLat(lat), lon: normalizeLon(lon) };
}
