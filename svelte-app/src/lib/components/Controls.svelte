<script>
  import { createEventDispatcher, onDestroy } from 'svelte';
  import {
    AUTOCOMPLETE_MIN_CHARS,
    AUTOCOMPLETE_DELAY,
    COLOR_PALETTES,
    DEFAULT_RESULTS_LIMIT,
    EXTENDED_MAX_RESULTS_LIMIT,
    MAX_RESULTS_LIMIT,
    MIN_RESULTS_LIMIT
  } from '../constants.js';
  import { placeAutocomplete, taxaAutocomplete } from '../services/autocomplete.js';
  import { debounce } from '../utils/debounce.js';

  const dispatch = createEventDispatcher();

  export let taxonQuery = 'Pyrostegia venusta';
  export let placeQuery = '';
  export let selectedPalette = COLOR_PALETTES[0].key;
  export let paletteOptions = COLOR_PALETTES;
  export let maxResults = DEFAULT_RESULTS_LIMIT;
  export let highVolumeEnabled = false;
  export let phenophaseVisibility = {
    flowering: true,
    fruiting: true,
    any: true
  };
  export let submitting = false;
  export let statusMessage = '';
  export let showRandomizer = true;
  export let disableRandomizer = false;
  export let allowCancel = true;

  const phenophaseOptions = [
    { key: 'flowering', label: 'Flowering' },
    { key: 'fruiting', label: 'Fruiting' },
    { key: 'any', label: 'Any observation' }
  ];

  const speciesOptionsId = 'species-options';
  const placeOptionsId = 'place-options';
  let speciesSuggestions = [];
  let placeSuggestions = [];
  let speciesFetchTicket = 0;
  let placeFetchTicket = 0;

  const emit = (type, detail) => dispatch(type, detail);

  const handleSubmit = (event) => {
    event.preventDefault();
    emit('submit');
  };

  const findSuggestion = (list, value) => {
    const normalized = value?.trim().toLowerCase();
    if (!normalized) return null;
    return list.find((suggestion) => suggestion.value?.toLowerCase() === normalized) ?? null;
  };

  const speciesFetcher = debounce(async (value) => {
    const query = value.trim();
    if (query.length < AUTOCOMPLETE_MIN_CHARS) {
      speciesSuggestions = [];
      return;
    }
    const ticket = ++speciesFetchTicket;
    try {
      const suggestions = await taxaAutocomplete.fetchSuggestions(query);
      if (ticket === speciesFetchTicket) {
        speciesSuggestions = suggestions;
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        console.error(error);
      }
    }
  }, AUTOCOMPLETE_DELAY);

  const placeFetcher = debounce(async (value) => {
    const query = value.trim();
    if (query.length < AUTOCOMPLETE_MIN_CHARS) {
      placeSuggestions = [];
      return;
    }
    const ticket = ++placeFetchTicket;
    try {
      const suggestions = await placeAutocomplete.fetchSuggestions(query);
      if (ticket === placeFetchTicket) {
        placeSuggestions = suggestions;
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        console.error(error);
      }
    }
  }, AUTOCOMPLETE_DELAY);

  const handleTaxonInput = (event) => {
    const value = event.currentTarget.value;
    emit('taxoninput', value);
    speciesFetcher(value);
  };

  const handlePlaceInput = (event) => {
    const value = event.currentTarget.value;
    emit('placeinput', value);
    placeFetcher(value);
  };

  const finalizeTaxonMatch = () => {
    const match = findSuggestion(speciesSuggestions, taxonQuery);
    emit('taxonmatch', match);
  };

  const finalizePlaceMatch = () => {
    const match = findSuggestion(placeSuggestions, placeQuery);
    emit('placematch', match);
  };

  onDestroy(() => {
    speciesFetcher.cancel?.();
    placeFetcher.cancel?.();
  });
</script>

<form class="controls" on:submit={handleSubmit}>
  <label class="species-label">
    <span>Species or taxon</span>
    <div class="species-input-row">
      <input
        id="species"
        name="species"
        type="text"
        placeholder="Search iNaturalist taxa…"
        autocomplete="off"
        list={speciesOptionsId}
        value={taxonQuery}
        on:input={handleTaxonInput}
        on:change={finalizeTaxonMatch}
        on:blur={finalizeTaxonMatch}
      />
      {#if showRandomizer}
        <button
          class="ghost-button"
          type="button"
          on:click={() => emit('randomize')}
          disabled={disableRandomizer}
        >
          Surprise me
        </button>
      {/if}
    </div>
    <datalist id={speciesOptionsId}>
      {#each speciesSuggestions as suggestion, index}
        <option value={suggestion.value} data-index={index}>{suggestion.label}</option>
      {/each}
    </datalist>
    <p class="hint">
      Start typing ≥ {AUTOCOMPLETE_MIN_CHARS} letters to pull taxa from iNaturalist.
    </p>
  </label>

  <label>
    <span>Place filter</span>
      <input
        id="place"
        name="place"
        type="text"
        placeholder="Optional — park, country, or iNat place"
        autocomplete="off"
        list={placeOptionsId}
        value={placeQuery}
        on:input={handlePlaceInput}
        on:change={finalizePlaceMatch}
        on:blur={finalizePlaceMatch}
      />
    <datalist id={placeOptionsId}>
      {#each placeSuggestions as suggestion, index}
        <option value={suggestion.value} data-index={index}>{suggestion.label}</option>
      {/each}
    </datalist>
  </label>

  <fieldset class="phenophase-toggle">
    <legend>Phenophases</legend>
    {#each phenophaseOptions as option}
      <label>
        <input
          type="checkbox"
          checked={phenophaseVisibility[option.key]}
          on:change={(event) =>
            emit('phenophasechange', {
              key: option.key,
              value: event.currentTarget.checked
            })}
        />
        {option.label}
      </label>
    {/each}
  </fieldset>

  <label class="palette-control">
    <span>Color palette</span>
    <select
      name="palette"
      value={selectedPalette}
      on:change={(event) => emit('palettechange', event.currentTarget.value)}
    >
      {#each paletteOptions as palette}
        <option value={palette.key}>{palette.label}</option>
      {/each}
    </select>
    <p class="hint">Colors encode the day-of-year across the map markers.</p>
  </label>

  <label class="max-results-label">
    <span>Max observations per panel</span>
    <input
      name="maxResults"
      type="number"
      min={MIN_RESULTS_LIMIT}
      max={highVolumeEnabled ? EXTENDED_MAX_RESULTS_LIMIT : MAX_RESULTS_LIMIT}
      value={maxResults}
      on:change={(event) => emit('maxchange', Number(event.currentTarget.value))}
    />
    <p class="hint">
      Min {MIN_RESULTS_LIMIT}; default {DEFAULT_RESULTS_LIMIT.toLocaleString()} (max {MAX_RESULTS_LIMIT.toLocaleString()}).
      High-volume mode bumps to {EXTENDED_MAX_RESULTS_LIMIT.toLocaleString()}.
    </p>
  </label>

  <label class="checkbox-control">
    <input
      type="checkbox"
      checked={highVolumeEnabled}
      on:change={(event) => emit('highvolumechange', event.currentTarget.checked)}
    />
    Enable high-volume (10,000 / panel)
  </label>

  <div class="curation-links">
    <slot name="curation">
      <button class="ghost-button" type="button" disabled>
        Curation links coming soon
      </button>
    </slot>
  </div>

  <div class="actions">
    <button type="submit" disabled={submitting}>
      {submitting ? 'Fetching…' : 'Render panels'}
    </button>
    {#if submitting && allowCancel}
      <button type="button" class="ghost-button cancel-button" on:click={() => emit('cancel')}>
        Stop fetching
      </button>
    {/if}
    <p class="status-message">{statusMessage}</p>
  </div>
</form>

<style>
  .controls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 1rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.25rem;
    align-items: end;
  }

  label {
    display: flex;
    flex-direction: column;
    font-size: 0.9rem;
    gap: 0.35rem;
  }

  input,
  select {
    font: inherit;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    padding: 0.55rem 0.6rem;
    width: 100%;
  }

  .hint {
    font-size: 0.8rem;
    color: var(--muted);
    margin: 0;
  }

  .checkbox-control {
    flex-direction: row;
    align-items: center;
    gap: 0.45rem;
  }

  .species-label {
    gap: 0.5rem;
  }

  .species-input-row {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }

  .species-input-row input {
    flex: 1;
  }

  :global(.ghost-button) {
    border: 1px solid var(--border);
    background: transparent;
    color: var(--accent);
    border-radius: 0.5rem;
    padding: 0.45rem 0.8rem;
    font: inherit;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color 120ms ease, color 120ms ease;
  }

  :global(.ghost-button:disabled) {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .phenophase-toggle {
    border: 1px dashed var(--border);
    border-radius: 0.75rem;
    padding: 0.75rem 0.9rem;
    min-width: 220px;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .phenophase-toggle legend {
    font-size: 0.9rem;
    font-weight: 600;
    margin-bottom: 0.35rem;
  }

  .phenophase-toggle label {
    flex-direction: row;
    align-items: center;
    gap: 0.45rem;
  }

  .palette-control .hint,
  .max-results-label .hint {
    font-size: 0.8rem;
    color: var(--muted);
  }

  .curation-links {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .cancel-button {
    align-self: flex-start;
  }

  button[type='submit'] {
    font: inherit;
    padding: 0.65rem 1rem;
    border-radius: 0.6rem;
    border: none;
    background: var(--accent);
    color: #fff;
    cursor: pointer;
    transition: background 150ms ease;
  }

  button[type='submit']:disabled {
    background: #9ca3af;
    cursor: not-allowed;
  }

  .status-message {
    min-height: 1.25rem;
    margin: 0;
    color: var(--muted);
    font-size: 0.88rem;
  }
</style>
