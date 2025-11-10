<script>
  import Controls from './lib/components/Controls.svelte';
  import Legend from './lib/components/Legend.svelte';
  import Panel from './lib/components/Panel.svelte';
  import SimpleMap from './lib/components/SimpleMap.svelte';
  import StatusBar from './lib/components/StatusBar.svelte';
  import { HERO_COPY } from './lib/copy.js';
  import { DEFAULT_TAXON_ID, IDENTIFY_URL_TEMPLATE } from './lib/constants.js';
  import { activePalette, appStore, viewSummary } from './lib/stores/appStore.js';
  import { toMapPoints } from './lib/utils/observations.js';

  $: filters = $appStore.filters;
  $: panels = $appStore.panels;
  $: status = $appStore.status;
  $: palette = $activePalette;
  $: summary = $viewSummary;
  $: datasets = $appStore.datasets;
  $: panelPoints = {
    flowering: toMapPoints(datasets.flowering || []),
    fruiting: toMapPoints(datasets.fruiting || []),
    any: toMapPoints(datasets.any || [])
  };
  $: randomizing = $appStore.randomizing;
  $: curationLink = IDENTIFY_URL_TEMPLATE.replace(
    '{taxon_id}',
    filters.taxonId || DEFAULT_TAXON_ID
  );
</script>

<div class="app-shell">
  <header>
    <h1>{HERO_COPY.title}</h1>
    <p>{HERO_COPY.blurb}</p>
  </header>

  <Controls
    taxonQuery={filters.taxonQuery}
    placeQuery={filters.placeQuery}
    maxResults={filters.maxResults}
    highVolumeEnabled={filters.highVolumeEnabled}
    phenophaseVisibility={filters.phenophaseVisibility}
    selectedPalette={filters.paletteKey}
    submitting={status.phase === 'fetching'}
    statusMessage={status.message}
    disableRandomizer={randomizing || status.phase === 'fetching'}
    allowCancel={true}
    on:taxoninput={(event) => appStore.setTaxonQuery(event.detail)}
    on:taxonmatch={(event) => appStore.setTaxonId(event.detail?.id ?? '')}
    on:placeinput={(event) => appStore.setPlaceQuery(event.detail)}
    on:placematch={(event) => appStore.setPlaceId(event.detail?.id ?? '')}
    on:palettechange={(event) => appStore.setPalette(event.detail)}
    on:maxchange={(event) => appStore.setMaxResults(event.detail)}
    on:highvolumechange={(event) => appStore.setHighVolumeEnabled(event.detail)}
    on:phenophasechange={(event) => appStore.setPhenophaseVisibility(event.detail)}
    on:randomize={() => appStore.randomizeTaxon()}
    on:cancel={() => appStore.cancelFetch()}
    on:submit={() => appStore.submit()}
  >
    <a class="ghost-button" slot="curation" href={curationLink} target="_blank" rel="noreferrer">
      Review missing flower tags
    </a>
  </Controls>

  <StatusBar
    statusMessage={status.message}
    summary={summary}
    critical={status.phase === 'error'}
  />
  <Legend stops={palette.stops} />

  <div class="panels">
    {#each panels as panel (panel.key)}
      <Panel
        title={panel.title}
        subtitle={panel.subtitle}
        count={panel.count}
        loadingText={panel.loadingText}
        legendStops={palette.stops}
        hidden={!panel.isVisible}
      >
        <SimpleMap slot="map" points={panelPoints[panel.key] || []} paletteStops={palette.stops} />
      </Panel>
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
