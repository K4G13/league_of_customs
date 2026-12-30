<script>
  import { RefreshCw, Save, Trash2, Unlink } from "@lucide/svelte";
  import PlayerIdentity from "../shared/PlayerIdentity.svelte";
  import SortableHeader from "../shared/SortableHeader.svelte";
  import { nextSort, sortRows } from "../../data/sorting.js";
  import { rankPlayers } from "../../data/game-data.js";

  let {
    me,
    matches,
    members,
    version,
    readOnly = false,
    memberError = "",
    preferenceError = "",
    playerDisplayMode = "league",
    onSaveLink,
    onSetPlayerDisplayMode,
    onSaveConfig,
    onUnlink,
    onDeleteMatch,
    onDeleteAll,
    onRefreshMembers,
  } = $props();

  let selectedPuuid = $state("");
  let guildId = $state("");
  let roleName = $state("");
  let status = $state("");
  let linkedSortField = $state("nick");
  let linkedSortDirection = $state("asc");
  let matchSortField = $state("date");
  let matchSortDirection = $state("desc");

  $effect(() => {
    selectedPuuid = me.puuid || "";
    guildId = me.guild || "";
    roleName = me.role || "";
  });

  const players = $derived(rankPlayers(matches));
  const linkedMembers = $derived(
    sortRows(
      members.filter((member) => member.puuid),
      linkedSortField,
      linkedSortDirection,
      (member, field) => (field === "name" ? member.nick : member[field]),
    ),
  );
  const newestMatches = $derived(
    sortRows(matches, matchSortField, matchSortDirection),
  );

  function changeLinkedSort(field) {
    const next = nextSort(field, linkedSortDirection, linkedSortField);
    linkedSortField = next.field;
    linkedSortDirection = next.direction;
  }

  function changeMatchSort(field) {
    const next = nextSort(field, matchSortDirection, matchSortField);
    matchSortField = next.field;
    matchSortDirection = next.direction;
  }

  function gamePlayer(member) {
    return players.find((player) => player.key === member.puuid);
  }

  function accountIdentity(member) {
    const player = gamePlayer(member);
    return {
      key: member.puuid,
      name: player?.name || "Nick LoL niedostępny",
      gameName: player?.name,
      avatar: player?.avatar,
    };
  }

  async function saveLink() {
    try {
      await onSaveLink(selectedPuuid);
      status = selectedPuuid
        ? "Konto LoL zostało połączone."
        : "Odłączono konto LoL.";
    } catch (error) {
      status = error.message;
    }
  }

  async function saveConfig() {
    try {
      const result = await onSaveConfig(guildId.trim(), roleName.trim());
      status = `Zapisano. Osoby z rolą: ${result.count}`;
    } catch (error) {
      status = error.message;
    }
  }

  async function unlinkEveryone() {
    if (!window.confirm("Odpiąć wszystkim konta LoL?")) return;
    try {
      await onUnlink();
      status = "Odpięto wszystkie konta LoL.";
    } catch (error) {
      status = error.message;
    }
  }

  async function removeMatch(matchId) {
    if (!window.confirm(`Usunąć mecz ${matchId}?`)) return;
    try {
      await onDeleteMatch(matchId);
      status = `Usunięto mecz ${matchId}.`;
    } catch (error) {
      status = error.message;
    }
  }

  async function removeAllMatches() {
    if (!window.confirm("Usunąć wszystkie mecze? Tego nie da się cofnąć.")) {
      return;
    }
    try {
      await onDeleteAll();
      status = "Usunięto wszystkie mecze.";
    } catch (error) {
      status = error.message;
    }
  }

  async function refreshMemberList() {
    try {
      await onRefreshMembers();
      status = "Lista członków została odświeżona.";
    } catch (error) {
      status = error.message;
    }
  }

  function changePlayerDisplayMode(event) {
    try {
      onSetPlayerDisplayMode(event.currentTarget.value);
      status = "Zapisano sposób wyświetlania graczy.";
    } catch (error) {
      status = error.message;
    }
  }
</script>

<section>
  <h2>Ustawienia</h2>
  <p role="status">{status}</p>

  <div class="settings-section appearance-settings">
    <h3>Wyświetlanie graczy</h3>
    <label for="player-display-mode">Nick i ikona na listach</label>
    <select
      id="player-display-mode"
      value={playerDisplayMode}
      onchange={changePlayerDisplayMode}
    >
      <option value="league">League of Legends (domyślnie)</option>
      <option value="discord">Discord</option>
      <option value="both">Discord i League of Legends</option>
    </select>
    <p>To ustawienie jest zapisywane tylko w tej przeglądarce.</p>
    {#if preferenceError}<p class="error">{preferenceError}</p>{/if}
  </div>

  {#if me.member}
    <div class="settings-section">
      <h3>Moje konto LoL</h3>
      <div class="controls">
        <select bind:value={selectedPuuid} disabled={readOnly} aria-label="Wybierz konto LoL">
          <option value="">Nie wybrano</option>
          {#each players as player (player.key)}
            <option value={player.key}>
              {members.find((member) => member.puuid === player.key)?.nick
                ? `${members.find((member) => member.puuid === player.key).nick} — `
                : ""}{player.name}
            </option>
          {/each}
        </select>
        <button class="button-with-icon" disabled={readOnly} onclick={saveLink}>
          <Save size={16} aria-hidden="true" />
          Zapisz konto
        </button>
      </div>
    </div>
  {/if}

  {#if me.admin}
    <div class="settings-section">
      <h3>Discord</h3>
      <div class="controls">
        <input bind:value={guildId} placeholder="ID serwera" aria-label="ID serwera Discord" />
        <input bind:value={roleName} placeholder="Nazwa roli" aria-label="Nazwa roli Discord" />
        <button class="button-with-icon" onclick={saveConfig}>
          <Save size={16} aria-hidden="true" />
          Zapisz
        </button>
        <button class="button-with-icon" onclick={unlinkEveryone}>
          <Unlink size={16} aria-hidden="true" />
          Odepnij wszystkie konta
        </button>
      </div>
      {#if memberError}<p class="error">{memberError}</p>{/if}
    </div>

    <div class="settings-section">
      <div class="section-heading">
        <h3>Połączone konta</h3>
        <button class="button-with-icon" onclick={refreshMemberList}>
          <RefreshCw size={16} aria-hidden="true" />
          Odśwież listę
        </button>
      </div>

      {#if linkedMembers.length}
        <table>
          <thead>
            <tr>
              <th><SortableHeader field="nick" label="Gracz" sortField={linkedSortField} sortDirection={linkedSortDirection} onSort={changeLinkedSort} /></th>
            </tr>
          </thead>
          <tbody>
            {#each linkedMembers as member (member.id)}
              <tr>
                <td>
                  <PlayerIdentity
                    player={accountIdentity(member)}
                    {members}
                    {version}
                  />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      {:else}
        <p>Brak połączonych kont.</p>
      {/if}
    </div>

    <div class="settings-section">
      <h3>Baza meczów</h3>
      <p>Mecze w bazie: {matches.length}</p>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th><SortableHeader field="date" label="Data" sortField={matchSortField} sortDirection={matchSortDirection} onSort={changeMatchSort} /></th>
              <th><SortableHeader field="id" label="ID meczu" sortField={matchSortField} sortDirection={matchSortDirection} onSort={changeMatchSort} /></th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {#each newestMatches as match (match.id)}
              <tr>
                <td>{new Date(match.date).toLocaleString("pl")}</td>
                <td>{match.id}</td>
                <td>
                  <button class="button-with-icon" onclick={() => removeMatch(match.id)}>
                    <Trash2 size={15} aria-hidden="true" />
                    Usuń
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <button class="button-with-icon" disabled={!matches.length} onclick={removeAllMatches}>
        <Trash2 size={16} aria-hidden="true" />
        Usuń wszystkie mecze
      </button>
    </div>
  {/if}

  <div class="settings-section">
    <h3>Łącznik League of Legends</h3>
    <p>
      Uruchom łącznik na komputerze z włączonym klientem LoL, wskazując adres
      tej strony:
    </p>
    <code>connector.exe {window.location.origin}</code>
  </div>
</section>

<style>
  h2 {
    margin: 32px 0 12px;
  }

  h3 {
    margin: 16px 0 8px;
  }

  .settings-section {
    margin: 18px 0;
    padding: 14px;
    border: 1px solid #111;
  }

  .appearance-settings {
    display: grid;
    justify-items: start;
    gap: 8px;
  }

  .appearance-settings h3,
  .appearance-settings p {
    margin: 0;
  }

  .controls,
  .section-heading {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .section-heading {
    justify-content: space-between;
  }

  .section-heading h3 {
    margin: 0;
  }

  .controls input,
  .controls select {
    flex: 1 1 220px;
    min-width: min(220px, 100%);
  }

  .settings-section .table-scroll {
    width: 100%;
  }

  input,
  select,
  button {
    padding: 9px 14px;
    border: 1px solid #111;
    background: #fff;
    color: inherit;
    font: inherit;
  }

  button {
    cursor: pointer;
  }

  button:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }

  .table-scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 18px;
  }

  th,
  td {
    padding: 7px 6px;
    border-bottom: 1px solid #111;
    text-align: left;
  }

  code {
    overflow-wrap: anywhere;
  }

  .error {
    color: #a00;
  }
</style>
