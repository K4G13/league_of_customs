<script>
  import { Crown, Search, Shuffle, X } from "@lucide/svelte";
  import PlayerIdentity from "../shared/PlayerIdentity.svelte";
  import SortableHeader from "../shared/SortableHeader.svelte";
  import { nextSort, sortRows } from "../../data/sorting.js";
  import { rankPlayers } from "../../data/game-data.js";

  let {
    matches,
    members,
    version,
    memberError = "",
  } = $props();

  let search = $state("");
  let selectedPlayers = $state([]);
  let draftPlayers = $state([]);
  let status = $state("");
  let suggestionSortField = $state("nick");
  let suggestionSortDirection = $state("asc");

  const rankingByPuuid = $derived(
    new Map(rankPlayers(matches).map((player) => [player.key, player])),
  );
  const availablePlayers = $derived(
    (() => {
      const leaguePlayers = [...rankingByPuuid.values()].map((player) => {
        const member = members.find((entry) => entry.puuid === player.key);
        return {
          ...player,
          id: member?.id || `lol:${player.key}`,
          puuid: player.key,
          nick: member?.nick || player.name,
          discordNick: member?.nick,
          discordAvatar: member?.discordAvatar,
          gameName: player.name,
          lolNick: player.name,
          rating: player.rating,
        };
      });
      const discordOnlyPlayers = members
        .filter(
          (member) =>
            !member.puuid || !rankingByPuuid.has(member.puuid),
        )
        .map((member) => ({
          ...member,
          key: member.puuid || `discord:${member.id}`,
          nick: member.nick || "Użytkownik Discord",
          name: member.nick || "Użytkownik Discord",
          discordNick: member.nick,
          discordAvatar: member.discordAvatar,
          gameName: null,
          lolNick: null,
          rating: 50,
        }));

      return [...leaguePlayers, ...discordOnlyPlayers];
    })(),
  );
  const suggestions = $derived.by(() => {
    const query = search.trim().toLocaleLowerCase("pl");
    const matchesQuery = availablePlayers.filter(
        (player) =>
          !selectedPlayers.some((selected) => selected.id === player.id) &&
          `${player.nick} ${player.name} ${player.gameName || ""}`
            .toLocaleLowerCase("pl")
            .includes(query),
      );

    return sortRows(
      matchesQuery,
      suggestionSortField,
      suggestionSortDirection,
      (player, field) => {
        if (field === "nick") return player.nick;
        if (field === "games") return player.games?.length || 0;
        if (field === "rating") return player.rating;
        if (field === "discord") return player.discordNick || "";
        return player.name;
      },
    );
  });

  const suggestionSortLabel = $derived(
    {
      nick: "Nick",
      name: "Nick LoL",
      discord: "Nick Discord",
      games: "Mecze",
      rating: "Ranking",
    }[suggestionSortField],
  );

  function changeSuggestionSort(field) {
    const next = nextSort(
      field,
      suggestionSortDirection,
      suggestionSortField,
    );
    suggestionSortField = next.field;
    suggestionSortDirection = next.direction;
  }

  function addPlayer(player) {
    if (selectedPlayers.length >= 10) return;
    selectedPlayers = [...selectedPlayers, player];
    search = "";
    draftPlayers = [];
    status = "";
  }

  function removePlayer(index) {
    selectedPlayers = selectedPlayers.filter((_, current) => current !== index);
    draftPlayers = [];
  }

  function startDraft() {
    if (selectedPlayers.length !== 10) {
      status = "Wybierz dokładnie 10 graczy.";
      return;
    }

    const shuffled = [...selectedPlayers];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[swapIndex]] = [
        shuffled[swapIndex],
        shuffled[index],
      ];
    }

    draftPlayers = shuffled.map((player, index) => ({
      ...player,
      zone: index < 2 ? index + 1 : 0,
      captain: index < 2,
    }));
    status = "Przeciągnij graczy do drużyn lub kliknij ich, aby przenieść.";
  }

  function movePlayer(index, destination) {
    const player = draftPlayers[index];
    if (!player || player.captain) return;

    const destinationSize = draftPlayers.filter(
      (entry) => entry.zone === destination,
    ).length;
    if (
      destination !== 0 &&
      player.zone !== destination &&
      destinationSize >= 5
    ) {
      return;
    }

    draftPlayers = draftPlayers.map((entry, currentIndex) =>
      currentIndex === index ? { ...entry, zone: destination } : entry,
    );
  }

  function dropPlayer(event, destination) {
    event.preventDefault();
    const index = Number(event.dataTransfer.getData("text/plain"));
    if (Number.isInteger(index)) movePlayer(index, destination);
  }

  function draftPlayersInZone(zone) {
    return draftPlayers
      .map((player, index) => ({ ...player, index }))
      .filter((player) => player.zone === zone)
      .sort((a, b) => Number(b.captain) - Number(a.captain));
  }

  function movePlayerByClick(index, zone) {
    const destination =
      zone === 0
        ? draftPlayers.filter((player) => player.zone === 1).length < 5
          ? 1
          : 2
        : zone === 1
          ? 2
          : 0;
    movePlayer(index, destination);
  }

  function handlePlayerKeydown(event, index, zone) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    movePlayerByClick(index, zone);
  }

  function teamAverage(zone) {
    const team = draftPlayers.filter((player) => player.zone === zone);
    if (!team.length) return "-";
    return (
      team.reduce((total, player) => total + player.rating, 0) / team.length
    ).toFixed(1);
  }
</script>

<section>
  <h2>Losowanie drużyn</h2>

  {#if memberError}<p class="error">{memberError}</p>{/if}
  <div class="search">
      <label for="player-search">
        <Search size={15} aria-hidden="true" />
        Szukaj gracza po nicku Discord lub LoL
      </label>
      <input
        id="player-search"
        bind:value={search}
        autocomplete="off"
        placeholder="Szukaj gracza…"
      />
      <div class="suggestion-sort">
        <label for="suggestion-sort-field">Sortuj po</label>
        <select id="suggestion-sort-field" bind:value={suggestionSortField}>
          <option value="nick">Nick</option>
          <option value="name">Nick LoL</option>
          <option value="discord">Nick Discord</option>
          <option value="games">Mecze</option>
          <option value="rating">Ranking</option>
        </select>
        <SortableHeader
          field={suggestionSortField}
          label={suggestionSortLabel}
          sortField={suggestionSortField}
          sortDirection={suggestionSortDirection}
          onSort={changeSuggestionSort}
        />
      </div>

      {#if search && selectedPlayers.length < 10}
        <div class="suggestions">
          {#each suggestions as player (player.id)}
            <button class="suggestion" onclick={() => addPlayer(player)}>
              <PlayerIdentity {player} {members} {version} />
            </button>
          {:else}
            <p>Nie znaleziono gracza.</p>
          {/each}
        </div>
      {/if}
  </div>

  <div class="selected-players">
      <strong>Wybrani: {selectedPlayers.length}/10</strong>
      {#each selectedPlayers as player, index (player.id)}
        <button
          class="selected-player"
          aria-label={`Usuń ${player.nick}`}
          title={`Usuń ${player.nick}`}
          onclick={() => removePlayer(index)}
        >
          <PlayerIdentity {player} {members} {version} />
          <X size={16} aria-hidden="true" />
        </button>
      {/each}
  </div>

  <button class="button-with-icon" onclick={startDraft}>
      <Shuffle size={16} aria-hidden="true" />
      Losuj kapitanów
    </button>
  <p role="status">{status}</p>

  {#if draftPlayers.length}
      <div class="draft-zones">
        {#each ["Dostępni", "Drużyna 1", "Drużyna 2"] as title, zone (zone)}
          <div
            class="draft-zone"
            role="region"
            aria-label={title}
            ondragover={(event) => event.preventDefault()}
            ondrop={(event) => dropPlayer(event, zone)}
          >
            <h3>{title} ({draftPlayersInZone(zone).length})</h3>
            {#if zone > 0}
              <p>Średni ranking: {teamAverage(zone)}</p>
            {/if}

            {#each draftPlayersInZone(zone) as player (player.id)}
              <div
                class="draft-player"
                draggable={!player.captain}
                role="button"
                tabindex={player.captain ? -1 : 0}
                aria-disabled={player.captain}
                aria-label={`${player.nick}${player.gameName ? `, ${player.gameName}` : ""}`}
                ondragstart={(event) =>
                  event.dataTransfer.setData("text/plain", String(player.index))}
                onclick={() => movePlayerByClick(player.index, zone)}
                onkeydown={(event) =>
                  handlePlayerKeydown(event, player.index, zone)}
              >
                <PlayerIdentity {player} {members} {version} />
                {#if player.captain}
                  <strong class="captain-badge">
                    <Crown size={14} aria-hidden="true" />
                    Kapitan
                  </strong>
                {/if}
              </div>
            {/each}
          </div>
        {/each}
      </div>
  {/if}
</section>

<style>
  h2 {
    margin: 32px 0 12px;
  }

  input,
  button {
    padding: 9px 16px;
    border: 1px solid #111;
    background: #fff;
    color: inherit;
    font: inherit;
  }

  button {
    cursor: pointer;
  }

  .search {
    position: relative;
    max-width: 460px;
  }

  label {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
  }

  .search input {
    width: 100%;
  }

  .suggestion-sort {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 8px;
  }

  .suggestion-sort label {
    margin: 0;
  }

  .suggestions {
    position: absolute;
    z-index: 2;
    top: 100%;
    left: 0;
    right: 0;
    max-height: 320px;
    overflow: auto;
    border: 1px solid #111;
    background: #fff;
  }

  .suggestion {
    display: block;
    width: 100%;
    text-align: left;
  }

  .selected-players {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin: 16px 0;
  }

  .selected-player {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 100%;
    text-align: left;
  }

  .selected-player > :global(.player-identity) {
    flex: 1;
    min-width: 0;
  }

  .draft-zones {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
    gap: 16px;
    margin-top: 16px;
  }

  .draft-zone {
    min-height: 280px;
    padding: 12px;
    border: 1px solid #111;
  }

  .draft-player {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 8px 0;
    padding: 8px;
    border: 1px solid #111;
    cursor: grab;
  }

  .draft-player :global(.player-identity) {
    flex: 1;
    min-width: 0;
  }

  .captain-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
  }

  .error {
    color: #a00;
  }
</style>
