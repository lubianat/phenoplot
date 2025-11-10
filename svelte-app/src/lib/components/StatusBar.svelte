<script>
  export let statusMessage = '';
  export let summary = '';
  export let critical = false;
</script>

<div class="status" data-critical={critical}>
  {statusMessage}
</div>
<div class="view-summary">
  {summary}
</div>

<style>
  .status {
    min-height: 1.25rem;
    color: var(--muted);
    font-size: 0.9rem;
  }

  .status[data-critical='true'] {
    color: #dc2626;
  }

  .view-summary {
    min-height: 1.25rem;
    color: var(--text);
    margin-top: -0.2rem;
    font-size: 0.95rem;
  }
</style>
