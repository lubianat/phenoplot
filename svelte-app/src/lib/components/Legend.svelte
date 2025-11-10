<script>
  import { MONTH_LABELS } from '../constants.js';

  export let title = 'Day-of-year palette';
  export let description =
    'Colors wrap around the calendar year. Markers share the same color scale as the vertical map legends.';
  export let stops = [];

  const gradientStyle = () => {
    if (!stops?.length) return '';
    const pieces = stops.map((stop) => `${stop.color} ${stop.t * 100}%`);
    return `linear-gradient(90deg, ${pieces.join(', ')})`;
  };
</script>

<section class="legend">
  <header>
    <h2>{title}</h2>
    <p>{description}</p>
  </header>
  <div class="legend-track" style={`background-image: ${gradientStyle()};`}>
    <div class="legend-ticks">
      {#each MONTH_LABELS as label, index}
        {#if index % 2 === 0}
          <span style={`left: ${(index / (MONTH_LABELS.length - 1)) * 100}%;`}>{label}</span>
        {/if}
      {/each}
    </div>
  </div>
</section>

<style>
  .legend {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.2rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  header {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    margin: 0;
  }

  h2 {
    margin: 0;
    font-size: 1.1rem;
  }

  p {
    margin: 0;
    color: var(--muted);
    font-size: 0.9rem;
  }

  .legend-track {
    position: relative;
    border-radius: 0.6rem;
    border: 1px solid var(--border);
    height: 32px;
  }

  .legend-ticks {
    position: absolute;
    inset: 100% 0 auto;
    display: flex;
    justify-content: space-between;
    font-size: 0.75rem;
    color: var(--muted);
    padding-top: 0.3rem;
  }

  .legend-ticks span {
    position: relative;
    transform: translateX(-50%);
  }
</style>
