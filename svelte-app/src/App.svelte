<script>
  import Controls from './lib/components/Controls.svelte';
  import Legend from './lib/components/Legend.svelte';
  import Panel from './lib/components/Panel.svelte';
  import StatusBar from './lib/components/StatusBar.svelte';
  import { HERO_COPY } from './lib/copy.js';
  import {
    COLOR_PALETTES,
    IDENTIFY_URL_TEMPLATE,
    MAX_RESULTS_LIMIT
  } from './lib/constants.js';

  const selectedPalette = COLOR_PALETTES[0];
  const defaultPhenophaseVisibility = {
    flowering: true,
    fruiting: true,
    any: true
  };

  const placeholderPanels = [
    {
      key: 'flowering',
      title: 'Flowering observations',
      subtitle: 'Bloom reports on iNat',
      count: 1284,
      loadingText: 'Static placeholder data for now.'
    },
    {
      key: 'fruiting',
      title: 'Fruiting observations',
      subtitle: 'Fruit/seed reports',
      count: 742,
      loadingText: 'Static placeholder data for now.'
    },
    {
      key: 'any',
      title: 'Any phenophase',
      subtitle: 'All verifiable records',
      count: 2000,
      loadingText: 'Static placeholder data for now.'
    }
  ];

  const curationLink = IDENTIFY_URL_TEMPLATE.replace('{taxon_id}', '58935');

  const summary = `Showing Pyrostegia venusta in any place · up to ${MAX_RESULTS_LIMIT.toLocaleString()} observations per panel · Solstice palette.`;
</script>

<div class="app-shell">
  <header>
    <h1>{HERO_COPY.title}</h1>
    <p>{HERO_COPY.blurb}</p>
  </header>

  <Controls
    taxonQuery="Pyrostegia venusta"
    maxResults={MAX_RESULTS_LIMIT}
    phenophaseVisibility={defaultPhenophaseVisibility}
    selectedPalette={selectedPalette.key}
    statusMessage="Form wiring coming soon."
  >
    <a class="ghost-button" slot="curation" href={curationLink} target="_blank" rel="noreferrer">
      Review missing flower tags
    </a>
  </Controls>

  <StatusBar statusMessage="Idle · waiting for filters." summary={summary} />
  <Legend stops={selectedPalette.stops} />

  <div class="panels">
    {#each placeholderPanels as panel (panel.key)}
      <Panel
        title={panel.title}
        subtitle={panel.subtitle}
        count={panel.count}
        loadingText={panel.loadingText}
        legendStops={selectedPalette.stops}
      />
    {/each}
  </div>
</div>

<style>
  :global(body) {
    background: var(--bg);
  }

  header {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
</style>
