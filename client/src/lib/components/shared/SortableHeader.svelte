<script>
  import { ArrowDown, ArrowUp, ArrowUpDown } from "@lucide/svelte";

  let {
    field,
    label,
    sortField,
    sortDirection,
    onSort,
  } = $props();

  const nextDirection = $derived(
    sortField === field
      ? sortDirection === "asc"
        ? "desc"
        : "asc"
      : "asc",
  );
</script>

<button
  type="button"
  class="sortable-header"
  aria-label={`Sortuj ${nextDirection === "asc" ? "rosnąco" : "malejąco"} po ${label}`}
  aria-pressed={sortField === field}
  title={`Sortuj ${nextDirection === "asc" ? "rosnąco" : "malejąco"} po ${label}`}
  onclick={() => onSort(field)}
>
  <span>{label}</span>
  {#if sortField === field}
    {#if sortDirection === "asc"}
      <ArrowUp size={13} aria-hidden="true" />
    {:else}
      <ArrowDown size={13} aria-hidden="true" />
    {/if}
  {:else}
    <ArrowUpDown size={13} aria-hidden="true" />
  {/if}
</button>

<style>
  .sortable-header {
    display: inline-flex;
    align-items: center;
    justify-content: inherit;
    gap: 4px;
    max-width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    box-shadow: none;
    font: inherit;
    letter-spacing: normal;
    text-align: inherit;
    cursor: pointer;
  }

  .sortable-header:hover:not(:disabled) {
    background: transparent;
    box-shadow: none;
  }

  .sortable-header svg {
    flex: none;
  }
</style>
