<script>
  import { onDestroy, onMount } from 'svelte';
  import { SimpleOSMMap } from '../maps/simpleOsmMap.js';

  export let points = [];
  export let paletteStops = [];

  let container;
  let map;

  const updatePoints = () => {
    if (map) {
      map.setPoints(points, { fit: !map.hasInteracted });
    }
  };

  const updatePalette = () => {
    if (map) {
      map.setColorStops(paletteStops);
    }
  };

  onMount(() => {
    map = new SimpleOSMMap(container, { colorStops: paletteStops });
    map.setPoints(points);
  });

  onDestroy(() => {
    map?.destroy?.();
    map = null;
  });

  $: points, updatePoints();
  $: paletteStops, updatePalette();
</script>

<div class="simple-map-root" bind:this={container} aria-label="Interactive map"></div>
