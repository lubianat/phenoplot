import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchObservations } from '../js/api.js';
import { MAX_RESULTS_LIMIT, PER_PAGE } from '../js/constants.js';

test('fetchObservations clamps requested results and reports bounded progress', async () => {
  const originalFetch = globalThis.fetch;
  let callCount = 0;

  const makeBatch = (size, offset) =>
    Array.from({ length: size }, (_, idx) => ({
      id: offset + idx,
      geojson: { coordinates: [0, 0] },
      observed_on_details: { year: 2023, month: 1, day: 1 },
      observed_on: '2023-01-01',
      user: { name: 'Tester' },
      photos: [],
      taxon: { name: 'Testus plantus' },
    }));

  globalThis.fetch = async () => {
    callCount += 1;
    const remaining = Math.max(MAX_RESULTS_LIMIT - (callCount - 1) * PER_PAGE, 0);
    const batchSize = Math.min(remaining, PER_PAGE);
    const payload = {
        results: makeBatch(batchSize, (callCount - 1) * PER_PAGE),
        total_results: MAX_RESULTS_LIMIT * 2,
      };
    return {
      ok: true,
      status: 200,
      async json() {
        return payload;
      },
    };
  };

  const progress = [];
  try {
    const { observations, totalResults } = await fetchObservations({
      species: 'Pyrostegia venusta',
      speciesId: '123',
      placeId: '456',
      phenology: 'flowering',
      maxResults: MAX_RESULTS_LIMIT * 2,
      onProgress: (info) => progress.push(info),
    });

    assert.equal(observations.length, MAX_RESULTS_LIMIT);
    assert.equal(totalResults, MAX_RESULTS_LIMIT * 2);
    const expectedPages = Math.ceil(MAX_RESULTS_LIMIT / PER_PAGE);
    assert(callCount >= expectedPages);
    assert(callCount <= expectedPages + 10);
    assert(progress.length > 0);
    assert(progress.every((entry) => entry.fetched <= MAX_RESULTS_LIMIT));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
