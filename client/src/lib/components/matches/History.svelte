<script>
  import { Plus, RefreshCw } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import MatchCard from "./MatchCard.svelte";
  import { groupSessions } from "$lib/data/game-data.js";
  import { nextSort, sortRows } from "$lib/data/sorting.js";
  import SortableHeader from "../shared/SortableHeader.svelte";

  let {
    matches,
    members,
    version,
    champions,
    runes,
    busy = false,
    readOnly = false,
    status = "",
    onSync,
    onAdd,
    onSaveSquad,
    onSelectPlayer,
  } = $props();

  let matchId = $state("");
  let matchSortField = $state("date");
  let matchSortDirection = $state("asc");
  const sessions = $derived(groupSessions(matches));
  const sortedSessions = $derived(
    sessions.map((session) => ({
      ...session,
      squads: session.squads.map((squad) => ({
        ...squad,
        matches: sortRows(
          squad.matches,
          matchSortField,
          matchSortDirection,
          (match, field) =>
            field === "id" ? String(match.id) : match[field],
        ),
      })),
    })),
  );

  function changeMatchSort(field) {
    const next = nextSort(field, matchSortDirection, matchSortField);
    matchSortField = next.field;
    matchSortDirection = next.direction;
  }

  function addMatch() {
    onAdd(matchId.trim());
    matchId = "";
  }
</script>

<section>
  <h2>Historia meczów</h2>
  <div class="controls">
    <Button
      variant="outline"
      size="lg"
      class="sync-button button-with-icon"
      disabled={busy || readOnly}
      onclick={onSync}
    >
      <RefreshCw size={17} aria-hidden="true" />
      Pobierz nowe mecze
    </Button>
    <input
      bind:value={matchId}
      disabled={readOnly}
      inputmode="numeric"
      placeholder="ID meczu"
      aria-label="ID meczu do dodania"
    />
    <Button
      variant="outline"
      disabled={busy || readOnly || !matchId.trim()}
      class="button-with-icon"
      onclick={addMatch}
    >
      <Plus size={16} aria-hidden="true" />
      Dodaj mecz
    </Button>
  </div>
  <p class="status" role="status">{status}</p>
  <div class="history-sort" aria-label="Sortowanie historii meczów">
    <span>Sortuj mecze:</span>
    <SortableHeader
      field="date"
      label="Data"
      sortField={matchSortField}
      sortDirection={matchSortDirection}
      onSort={changeMatchSort}
    />
    <SortableHeader
      field="duration"
      label="Czas"
      sortField={matchSortField}
      sortDirection={matchSortDirection}
      onSort={changeMatchSort}
    />
    <SortableHeader
      field="id"
      label="ID"
      sortField={matchSortField}
      sortDirection={matchSortDirection}
      onSort={changeMatchSort}
    />
  </div>

  {#if sessions.length === 0}
    <p>Brak meczów. Włącz klienta LoL i łącznik, a następnie pobierz mecze.</p>
  {:else}
    {#each sortedSessions as session (`${session.date}`)}
      <h2 class="session-heading">
        Sesja {new Date(session.date).toLocaleDateString("pl")}
      </h2>

      {#each session.squads as squad (`${session.date}-${squad.name}`)}
        <h3>{squad.name} · mecze: {squad.matches.length}</h3>
        {#each squad.matches as match (match.id)}
          <MatchCard
            {match}
            {members}
            {version}
            {champions}
            {runes}
            {readOnly}
            {onSaveSquad}
            {onSelectPlayer}
          />
        {/each}
      {/each}
    {/each}
  {/if}
</section>

<style>
  h2 {
    display: flex;
    align-items: center;
    gap: 16px;
    margin: 32px 0 8px;
    font-size: 22px;
  }

  .session-heading::after {
    content: "";
    flex: 1;
    border-top: 1px solid #111;
  }

  h3 {
    margin: 18px 0 6px;
  }

  .controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }

  .controls :global(.sync-button) {
    padding: 14px 32px;
    font-size: 17px;
  }

  .status {
    min-height: 1.5em;
  }

  .history-sort {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin: 8px 0 18px;
  }
</style>
