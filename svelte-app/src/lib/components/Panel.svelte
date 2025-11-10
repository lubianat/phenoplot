<script>
  export let title = 'Flowering';
  export let subtitle = 'Phenophase window';
  export let count = 0;
  export let loadingText = '';
  export let hidden = false;
  export let legendStops = [];

  const gradientStyle = () => {
    if (!legendStops?.length) return '';
    const pieces = legendStops.map((stop) => `${stop.color} ${stop.t * 100}%`);
    return `linear-gradient(180deg, ${pieces.join(', ')})`;
  };
</script>

<section class="panel" aria-hidden={hidden} data-hidden={hidden}>
  <header class="panel-header">
    <div>
      <p class="panel-kicker">{subtitle}</p>
      <h3>{title}</h3>
    </div>
    <div class="panel-meta">
      <p class="count">{count.toLocaleString()} observations</p>
      <p class="progress-text">{loadingText}</p>
    </div>
  </header>

  <div class="map-shell">
    <div class="map">
      <slot name="map">
        <div class="map-placeholder">
          Map component coming soon
        </div>
      </slot>
    </div>
    <div class="map-legend-rail">
      <div class="map-legend__track">
        <div class="map-legend__canvas" style={`background-image: ${gradientStyle()};`}></div>
        <div class="map-legend__ticks">
          <span data-edge="top">Jan</span>
          <span data-edge="middle">Jun</span>
          <span data-edge="bottom">Dec</span>
        </div>
      </div>
    </div>
  </div>
</section>

<style>
  :global(.panels) {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .panel {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 0.9rem;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  .panel[data-hidden='true'] {
    display: none;
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
  }

  .panel-kicker {
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-size: 0.75rem;
    color: var(--muted);
    margin: 0 0 0.25rem;
  }

  h3 {
    margin: 0;
    font-size: 1.2rem;
  }

  .panel-meta {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.1rem;
  }

  .count {
    color: var(--muted);
    font-size: 0.9rem;
    margin: 0;
  }

  .progress-text {
    font-size: 0.78rem;
    color: var(--muted);
    min-height: 1rem;
    margin: 0;
  }

  .map-shell {
    display: flex;
    gap: 0.75rem;
    align-items: stretch;
  }

  .map {
    flex: 1;
    min-height: 320px;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: #f8fafc;
    overflow: hidden;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .map-placeholder {
    text-align: center;
    color: var(--muted);
    font-size: 0.9rem;
  }

  .map-legend-rail {
    width: 90px;
    display: flex;
    justify-content: center;
  }

  .map-legend__track {
    position: relative;
    width: 100%;
    display: flex;
    justify-content: center;
  }

  .map-legend__canvas {
    width: 100%;
    border-radius: 0.4rem;
    border: 1px solid var(--border);
    height: 100%;
    min-height: 320px;
  }

  .map-legend__ticks {
    position: absolute;
    inset: 0;
    pointer-events: none;
    font-size: 0.7rem;
    color: var(--muted);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: flex-start;
    padding-left: 0.35rem;
  }

  .map-legend__ticks span {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }

  .map-legend__ticks span::before {
    content: '';
    width: 10px;
    height: 1px;
    background: var(--border);
    display: inline-flex;
  }

  @media (max-width: 900px) {
    .map-shell {
      flex-direction: column;
    }

    .map-legend-rail {
      width: 100%;
    }

    .map-legend__track {
      flex-direction: row-reverse;
      gap: 0.75rem;
    }

    .map-legend__canvas {
      min-height: 140px;
      width: 12px;
    }

    .map-legend__ticks {
      flex-direction: row;
      align-items: center;
    }
  }
</style>
