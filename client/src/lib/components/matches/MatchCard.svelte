<script>
  import { onDestroy } from "svelte";
  import {
    Bug,
    Castle,
    Clock3,
    Crown,
    Flame,
    Swords,
  } from "@lucide/svelte";
  import PlayerIdentity from "../shared/PlayerIdentity.svelte";
  import SortableHeader from "../shared/SortableHeader.svelte";
  import { nextSort, sortRows } from "../../data/sorting.js";

  let {
    match,
    version,
    champions,
    runes = {},
    members,
    focusPlayerKey = null,
    readOnly = false,
    onSaveSquad,
    onSelectPlayer,
  } = $props();

  let editingSquad = $state(false);
  let playerSortField = $state("");
  let playerSortDirection = $state("asc");
  let squadName = $state("");
  let saveError = $state("");
  let hoveredNode = $state("");
  let hoverPopoverTimer;
  let activePopover = null;
  let activePopoverAnchor = null;

  $effect(() => {
    if (!editingSquad) squadName = match.squad || "";
  });

  const goldDifference = $derived(
    match.frames.map((frame) =>
      match.players.reduce(
        (total, player) =>
          total + (player.team === 100 ? 1 : -1) * (frame.g[player.pid] || 0),
        0,
      ),
    ),
  );
  const goldLimit = $derived(
    Math.max(1000, ...goldDifference.map((difference) => Math.abs(difference))),
  );
  const matchEnd = $derived(
    Math.max(
      match.duration * 1000,
      match.frames.at(-1)?.t || 0,
    ),
  );
  const maxDamage = $derived(
    Math.max(1, ...match.players.map((player) => player.dmg || 0)),
  );
  const timelineEvents = $derived(
    (match.events || []).filter((event) =>
      ["CHAMPION_KILL", "BUILDING_KILL", "ELITE_MONSTER_KILL"].includes(
        event.type,
      ),
    ),
  );
  const timelineTicks = $derived(
    Array.from(
      { length: Math.floor(matchEnd / 300_000) + 1 },
      (_, index) => index * 300_000,
    ),
  );

  const monsterNames = {
    DRAGON: "smoka",
    BARON_NASHOR: "Barona",
    RIFTHERALD: "Heralda",
    HORDE: "larwę Pustki",
  };
  const laneNames = {
    TOP_LANE: "górnej alei",
    MID_LANE: "środkowej alei",
    BOT_LANE: "dolnej alei",
  };
  const roleNames = {
    TOP: "Górna aleja",
    JUNGLE: "Dżungla",
    MID: "Środkowa aleja",
    BOT: "Dolna aleja",
    SUPPORT: "Wsparcie",
  };
  const roleAssets = {
    TOP: "top",
    JUNGLE: "jungle",
    MID: "middle",
    BOT: "bottom",
    SUPPORT: "utility",
  };

  function formatClock(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function rune(id) {
    return runes[id];
  }

  function runeName(id) {
    return rune(id)?.name || `Rune ${id}`;
  }

  function runeIcon(id) {
    const icon = rune(id)?.icon;
    return icon && version
      ? `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/en_us/v1/${icon}`
      : "";
  }

  function getHoverPopover(element) {
    return element.classList.contains("hover-popover")
      ? element
      : element.querySelector(".hover-popover");
  }

  function showHoverPopover(event) {
    const anchor = event.currentTarget;
    const popover = getHoverPopover(anchor);
    if (!popover) return;

    clearTimeout(hoverPopoverTimer);
    hoverPopoverTimer = null;
    if (activePopover && activePopover !== popover) {
      activePopover.classList.remove("is-open");
    }

    activePopover = popover;
    activePopoverAnchor = anchor;
    popover.classList.add("is-open");

    const anchorRect = anchor.getBoundingClientRect();
    const popoverRect = popover.getBoundingClientRect();
    const left = Math.max(
      8,
      Math.min(anchorRect.left, window.innerWidth - popoverRect.width - 8),
    );
    const below = anchorRect.bottom + 8;
    const top =
      below + popoverRect.height <= window.innerHeight - 8
        ? below
        : Math.max(8, anchorRect.top - popoverRect.height - 8);

    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  }

  function keepHoverPopoverOpen() {
    clearTimeout(hoverPopoverTimer);
    hoverPopoverTimer = null;
  }

  function closeHoverPopover(popover) {
    popover.classList.remove("is-open");
    if (activePopover === popover) {
      activePopover = null;
      activePopoverAnchor = null;
    }
    clearTimeout(hoverPopoverTimer);
    hoverPopoverTimer = null;
  }

  function hideHoverPopover(event) {
    const popover = getHoverPopover(event.currentTarget);
    if (!popover) return;

    clearTimeout(hoverPopoverTimer);
    hoverPopoverTimer = setTimeout(() => {
      hoverPopoverTimer = null;
      if (
        popover.matches(":hover") ||
        (activePopoverAnchor && activePopoverAnchor.matches(":hover"))
      ) {
        return;
      }
      closeHoverPopover(popover);
    }, 150);
  }

  onDestroy(() => {
    clearTimeout(hoverPopoverTimer);
    if (activePopover) activePopover.classList.remove("is-open");
  });

  function goldPointText(frame, difference) {
    const team = difference < 0 ? "czerwoni" : "niebiescy";
    const gold = Math.abs(Math.round(difference)).toLocaleString("pl");
    return `${formatClock(frame.t)} — ${team}: ${gold} zł przewagi`;
  }

  function updateChartTooltip(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    hoveredNode =
      target.closest("[data-chart-tooltip]")?.getAttribute("data-chart-tooltip") ||
      "";
  }

  function championIcon(player) {
    const champion = champions[player.champ];
    return champion && version
      ? `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/en_us/v1/champion-icons/${champion.key}.png`
      : "";
  }

  function championName(player) {
    return champions[player.champ]?.name || String(player.champ);
  }

  function hasRunes(player) {
    return Boolean(
      player.runes?.primary?.style ||
        player.runes?.primary?.selections?.length,
    );
  }

  function itemIcon(itemId) {
    return itemId && version
      ? `https://ddragon.leagueoflegends.com/cdn/${version}/img/item/${itemId}.png`
      : "";
  }

  function roleIcon(role) {
    const position = roleAssets[role];
    return position
      ? `https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/svg/position-${position}.svg`
      : "";
  }

  function teamPlayers(teamId) {
    return sortRows(
      match.players.filter((player) => player.team === teamId),
      playerSortField,
      playerSortDirection,
      (player, field) => {
        if (field === "champ") return championName(player);
        if (field === "kda") {
          return (player.k + player.a) / Math.max(player.d, 1);
        }
        return player[field];
      },
    );
  }

  function changePlayerSort(field) {
    const next = nextSort(field, playerSortDirection, playerSortField);
    playerSortField = next.field;
    playerSortDirection = next.direction;
  }

  function playerById(participantId) {
    return match.players.find((player) => player.pid === participantId);
  }

  function playerName(participantId) {
    return playerById(participantId)?.name || "Miniony lub wieża";
  }

  function eventTeam(event) {
    if (event.type === "CHAMPION_KILL") {
      const killer = playerById(event.killerId);
      return killer?.team;
    }
    if (event.type === "BUILDING_KILL") {
      return event.teamId === 100 ? 200 : 100;
    }
    if (event.type === "ELITE_MONSTER_KILL") {
      return playerById(event.killerId)?.team;
    }
    return null;
  }

  function eventText(event) {
    const killer = match.players.find(
      (player) => player.pid === event.killerId,
    );
    const victim = match.players.find(
      (player) => player.pid === event.victimId,
    );
    const time = formatClock(event.timestamp);

    if (event.type === "CHAMPION_KILL") {
      const assists = (event.assistingParticipantIds || [])
        .map((participantId) => playerName(participantId))
        .join(", ");
      return `${time} — ${killer?.name || "Nieznany gracz"} zabija ${victim?.name || "nieznanego gracza"}${assists ? ` (asysty: ${assists})` : ""}`;
    }
    if (event.type === "BUILDING_KILL") {
      const building =
        event.buildingType === "INHIBITOR_BUILDING" ? "inhibitor" : "wieżę";
      const lane = laneNames[event.laneType];
      const action = killer?.name
        ? `${killer.name} niszczy ${building}`
        : `Drużyna ${event.teamId === 100 ? "niebieska" : "czerwona"} traci ${building}`;
      return `${time} — ${action}${lane ? ` na ${lane}` : ""}`;
    }
    if (event.type === "ELITE_MONSTER_KILL") {
      return `${time} — ${killer?.name || "Nieznany gracz"} zabija ${monsterNames[event.monsterType] || event.monsterType}`;
    }
    return "";
  }

  function eventColor(event) {
    return eventTeam(event) === 100 ? "#27c" : "#d33";
  }

  function eventY(event) {
    return eventTeam(event) === 100 ? 182 : 218;
  }

  function chartX(milliseconds) {
    return 20 + (milliseconds / matchEnd) * 960;
  }

  function goldY(difference) {
    return 90 - (difference / goldLimit) * 75;
  }

  async function saveSquad() {
    saveError = "";
    try {
      await onSaveSquad(match.id, squadName.trim());
      editingSquad = false;
    } catch (error) {
      saveError = error.message;
    }
  }
</script>

<article class="match-card">
  <details class="match-details">
    <summary>
      <span class="match-meta">
        <Clock3 size={15} aria-hidden="true" />
        {new Date(match.date).toLocaleTimeString("pl", {
          hour: "2-digit",
          minute: "2-digit",
        })}
        · {Math.round(match.duration / 60)} min
        <span class="match-id">
          <Swords size={15} aria-hidden="true" />
          ID {match.id}
        </span>
      </span>
      <span class="champion-line">
        {#each teamPlayers(100) as player (player.pid)}
          {#if championIcon(player)}
            <img src={championIcon(player)} alt="" title={player.name} />
          {/if}
        {/each}
        <b>vs</b>
        {#each teamPlayers(200) as player (player.pid)}
          {#if championIcon(player)}
            <img src={championIcon(player)} alt="" title={player.name} />
          {/if}
        {/each}
      </span>
    </summary>

    <div class="match-content">
      {#each [100, 200] as teamId (teamId)}
        <div class="table-scroll">
          <table class="team-table">
            <thead>
              <tr>
                <th>
                  <SortableHeader
                    field="name"
                    label={`${teamId === 100 ? "Niebiescy" : "Czerwoni"} · ${teamPlayers(teamId)[0]?.win ? "wygrana" : "przegrana"}`}
                    sortField={playerSortField}
                    sortDirection={playerSortDirection}
                    onSort={changePlayerSort}
                  />
                </th>
                <th>Build</th>
                <th><SortableHeader field="kda" label="K/D/A" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
                <th><SortableHeader field="dmg" label="Obrażenia" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
                <th><SortableHeader field="taken" label="Otrzymane" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
                <th><SortableHeader field="gold" label="Złoto" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
                <th><SortableHeader field="cs" label="CS" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
                <th><SortableHeader field="vision" label="Wizja" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
                <th><SortableHeader field="wards" label="Wardy" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
                <th><SortableHeader field="pinks" label="Control wardy" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
                <th><SortableHeader field="cleared" label="Zniszczone wardy" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
                <th><SortableHeader field="penta" label="Penty" sortField={playerSortField} sortDirection={playerSortDirection} onSort={changePlayerSort} /></th>
              </tr>
            </thead>
            <tbody>
              {#each teamPlayers(teamId) as player (player.pid)}
                <tr class={{ "focused-player": player.key === focusPlayerKey }}>
                  <td>
                    <PlayerIdentity
                      {player}
                      {members}
                      {version}
                      onSelect={onSelectPlayer}
                    />
                    <small class="player-details">
                      <span
                        class="hover-anchor champion-anchor"
                        role="group"
                        onpointerenter={showHoverPopover}
                        onpointerleave={hideHoverPopover}
                        onfocusin={showHoverPopover}
                        onfocusout={hideHoverPopover}
                      >
                        <button
                          type="button"
                          class="icon-trigger champion-trigger"
                          aria-label={championName(player)}
                          title={championName(player)}
                        >
                          {#if championIcon(player)}
                            <img src={championIcon(player)} alt="" loading="lazy" />
                          {:else}
                            <span class="champion-fallback">?</span>
                          {/if}
                        </button>
                        <span
                          class="hover-popover champion-popover"
                          role="tooltip"
                          onpointerenter={keepHoverPopoverOpen}
                          onpointerleave={hideHoverPopover}
                        >
                          {championName(player)}
                        </span>
                      </span>
                      <span class="role-badge" title={roleNames[player.role] || "Rola nieznana"}>
                        {#if roleIcon(player.role)}
                          <img src={roleIcon(player.role)} alt="" loading="lazy" />
                        {/if}
                        {roleNames[player.role] || "Rola nieznana"}
                      </span>
                      {#if hasRunes(player)}
                        <span
                          class="hover-anchor rune-anchor"
                          role="group"
                          onpointerenter={showHoverPopover}
                          onpointerleave={hideHoverPopover}
                          onfocusin={showHoverPopover}
                          onfocusout={hideHoverPopover}
                        >
                          <button
                            type="button"
                            class="icon-trigger rune-trigger"
                            aria-label={`Pokaż runy gracza ${player.name}`}
                            title={`Pokaż runy gracza ${player.name}`}
                          >
                            {#if runeIcon(player.runes.primary.selections?.[0] || player.runes.primary.style)}
                              <img
                                class="keystone-icon"
                                src={runeIcon(player.runes.primary.selections?.[0] || player.runes.primary.style)}
                                alt=""
                              />
                            {/if}
                            {#if player.runes.secondary?.style && runeIcon(player.runes.secondary.style)}
                              <img
                                class="secondary-style-icon"
                                src={runeIcon(player.runes.secondary.style)}
                                alt=""
                              />
                            {/if}
                          </button>
                          <div
                            class="hover-popover rune-popover"
                            role="tooltip"
                            onpointerenter={keepHoverPopoverOpen}
                            onpointerleave={hideHoverPopover}
                          >
                            {#each [player.runes.primary, player.runes.secondary] as runeSet, setIndex (setIndex)}
                              {#if runeSet?.style}
                                <div class="rune-tree">
                                  <strong>
                                    {#if runeIcon(runeSet.style)}
                                      <img src={runeIcon(runeSet.style)} alt="" />
                                    {/if}
                                    {runeName(runeSet.style)}
                                  </strong>
                                  {#each runeSet.selections || [] as runeId (runeId)}
                                    <span class="rune-selection">
                                      {#if runeIcon(runeId)}
                                        <img src={runeIcon(runeId)} alt="" />
                                      {/if}
                                      {runeName(runeId)}
                                    </span>
                                  {/each}
                                </div>
                              {/if}
                            {/each}
                          </div>
                        </span>
                      {/if}
                    </small>
                  </td>
                  <td class="items">
                    {#each player.items || [] as item, index (index)}
                      {#if itemIcon(item)}
                        <img src={itemIcon(item)} alt="" title={`Przedmiot ${item}`} />
                      {/if}
                    {/each}
                  </td>
                  <td>{player.k}/{player.d}/{player.a}</td>
                  <td>
                    {player.dmg}
                    <span
                      class="damage-bar"
                      style={`width: ${Math.round((player.dmg / maxDamage) * 80)}px`}
                    ></span>
                  </td>
                  <td>{player.taken}</td>
                  <td>{player.gold}</td>
                  <td>{player.cs}</td>
                  <td>{player.vision ?? "-"}</td>
                  <td>{player.wards}</td>
                  <td>{player.pinks}</td>
                  <td>{player.cleared}</td>
                  <td>{player.penta}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/each}

      {#if match.teams?.length}
        <div class="table-scroll objective-table">
          <table>
            <thead>
              <tr>
                <th>Drużyna</th>
                <th>Bany</th>
                <th><span class="objective-label"><Castle size={14} aria-hidden="true" /> Wieże</span></th>
                <th><span class="objective-label"><Castle size={14} aria-hidden="true" /> Inhibitory</span></th>
                <th><span class="objective-label"><Flame size={14} aria-hidden="true" /> Smoki</span></th>
                <th><span class="objective-label"><Crown size={14} aria-hidden="true" /> Barony</span></th>
                <th><span class="objective-label"><Bug size={14} aria-hidden="true" /> Heraldy</span></th>
                <th><span class="objective-label"><Bug size={14} aria-hidden="true" /> Larwy</span></th>
              </tr>
            </thead>
            <tbody>
              {#each match.teams as team (team.team)}
                <tr>
                  <th>{team.team === 100 ? "Niebiescy" : "Czerwoni"}</th>
                  <td class="items">
                    {#each team.bans || [] as championId (championId)}
                      {#if championIcon({ champ: championId })}
                        <img
                          src={championIcon({ champ: championId })}
                          alt={champions[championId]?.name || String(championId)}
                          title={champions[championId]?.name || String(championId)}
                        />
                      {/if}
                    {:else}
                      brak
                    {/each}
                  </td>
                  <td><span class="objective-count"><Castle size={14} aria-hidden="true" /> {team.tower ?? "-"}</span></td>
                  <td><span class="objective-count"><Castle size={14} aria-hidden="true" /> {team.inhib ?? "-"}</span></td>
                  <td><span class="objective-count"><Flame size={14} aria-hidden="true" /> {team.dragon ?? "-"}</span></td>
                  <td><span class="objective-count"><Crown size={14} aria-hidden="true" /> {team.baron ?? "-"}</span></td>
                  <td><span class="objective-count"><Bug size={14} aria-hidden="true" /> {team.herald ?? "-"}</span></td>
                  <td><span class="objective-count"><Bug size={14} aria-hidden="true" /> {team.grubs ?? "-"}</span></td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}

      {#if match.events?.length && match.frames?.length}
        <details class="timeline">
          <summary>Przebieg meczu</summary>
          <p class="chart-tooltip" role="status" aria-live="polite">
            {hoveredNode || "Przewaga złota: niebiescy ↑, czerwoni ↓. Najedź na punkt lub zdarzenie, aby zobaczyć szczegóły."}
          </p>
          <div class="chart-scroll">
            <svg
              class="chart"
              viewBox="0 0 1000 265"
              role="img"
              aria-label="Wykres przewagi złota i zdarzeń w meczu"
              font-size="12"
              fill="#444"
              onmousemove={updateChartTooltip}
              onmouseleave={() => (hoveredNode = "")}
            >
              <line x1="20" x2="980" y1="90" y2="90" stroke="#111" />
              <text x="20" y="14">
                Przewaga złota (maks. {Math.round(goldLimit).toLocaleString("pl")})
              </text>
              <polyline
                fill="none"
                stroke="#111"
                points={match.frames
                  .map(
                    (frame, index) =>
                      `${chartX(frame.t)},${goldY(goldDifference[index])}`,
                  )
                  .join(" ")}
              />
              {#each match.frames as frame, index (frame.t)}
                <circle
                  cx={chartX(frame.t)}
                  cy={goldY(goldDifference[index])}
                  r="5"
                  fill={goldDifference[index] < 0 ? "#d33" : "#27c"}
                  role="img"
                  aria-label={goldPointText(frame, goldDifference[index])}
                  data-chart-tooltip={goldPointText(frame, goldDifference[index])}
                >
                  <title>{goldPointText(frame, goldDifference[index])}</title>
                </circle>
              {/each}
              <line x1="20" x2="980" y1="200" y2="200" stroke="#111" />
              {#each timelineTicks as tick (tick)}
                <text x={chartX(tick)} y="258" text-anchor="middle">
                  {formatClock(tick)}
                </text>
              {/each}
              {#each timelineEvents as event, index (`${event.type}-${event.timestamp}-${index}`)}
                {#if event.type === "CHAMPION_KILL"}
                  <circle
                    cx={chartX(event.timestamp)}
                    cy={eventY(event)}
                    r="6"
                    fill={eventColor(event)}
                    stroke="#111"
                    role="img"
                    aria-label={eventText(event)}
                    data-chart-tooltip={eventText(event)}
                  >
                    <title>{eventText(event)}</title>
                  </circle>
                {:else if event.type === "BUILDING_KILL"}
                  <rect
                    x={chartX(event.timestamp) - 6}
                    y={eventY(event) - 6}
                    width="12"
                    height="12"
                    fill={eventColor(event)}
                    stroke="#111"
                    role="img"
                    aria-label={eventText(event)}
                    data-chart-tooltip={eventText(event)}
                  >
                    <title>{eventText(event)}</title>
                  </rect>
                {:else}
                  <path
                    d={`M${chartX(event.timestamp)} ${eventY(event) - 8}l8 8-8 8-8-8z`}
                    fill={eventColor(event)}
                    stroke="#111"
                    role="img"
                    aria-label={eventText(event)}
                    data-chart-tooltip={eventText(event)}
                  >
                    <title>{eventText(event)}</title>
                  </path>
                {/if}
              {/each}
            </svg>
          </div>
        </details>
      {:else}
        <p>Brak zapisanego przebiegu meczu. Pobierz mecz ponownie nowszym łącznikiem.</p>
      {/if}

      <details class="purchase-history">
        <summary>Kolejność zakupów</summary>
        {#if match.buys?.length}
          {#each match.players as player (player.pid)}
            <p class="buy">
              <PlayerIdentity
                {player}
                {members}
                {version}
                onSelect={onSelectPlayer}
              />
              {#each match.buys.filter((buy) => buy.pid === player.pid) as buy, index (`${buy.t}-${buy.item}-${index}`)}
                <span>
                  {#if itemIcon(buy.item)}
                    <img src={itemIcon(buy.item)} alt="" title={`Przedmiot ${buy.item}`} />
                  {/if}
                  <small>{formatClock(buy.t)}</small>
                </span>
              {/each}
            </p>
          {/each}
        {:else}
          <p>Brak zapisanych zakupów. Łącznik musi działać w trakcie gry, aby je rejestrować.</p>
        {/if}
      </details>

      {#if !readOnly}
        <div class="squad-editor">
          {#if editingSquad}
            <input bind:value={squadName} aria-label="Nazwa drużyny" placeholder="np. Squad 2" />
            <button onclick={saveSquad}>Zapisz nazwę drużyny</button>
            <button onclick={() => (editingSquad = false)}>Anuluj</button>
            {#if saveError}<p class="error">{saveError}</p>{/if}
          {:else}
            <button onclick={() => (editingSquad = true)}>Zmień squad</button>
          {/if}
        </div>
      {/if}
    </div>
  </details>
</article>

<style>
  .match-card {
    border: 1px solid #111;
    margin: 14px 0;
    box-shadow: 4px 4px #fff, 4px 4px 0 1px #111;
  }

  .match-details {
    display: block;
  }

  .match-meta,
  .match-id {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .match-meta {
    flex-wrap: wrap;
  }

  .player-details {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin: 4px 0 0 4px;
  }

  .focused-player {
    background: #f2f2f2;
  }

  .hover-anchor {
    display: inline-flex;
    align-items: center;
  }

  .icon-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    min-width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    cursor: help;
  }

  .icon-trigger:hover:not(:disabled) {
    background: transparent;
    box-shadow: none;
  }

  .champion-trigger img {
    width: 25px;
    height: 25px;
    border: 1px solid #aaa;
    border-radius: 50%;
    object-fit: cover;
  }

  .champion-fallback {
    display: grid;
    width: 25px;
    height: 25px;
    place-items: center;
    border: 1px solid #aaa;
    border-radius: 50%;
    font-size: 10px;
  }

  .rune-trigger img {
    width: 23px;
    height: 23px;
    object-fit: contain;
  }

  .rune-trigger .secondary-style-icon {
    width: 17px;
    height: 17px;
  }

  .hover-popover {
    display: none;
    position: fixed;
    top: 0;
    left: 0;
    z-index: 1000;
    max-width: calc(100vw - 16px);
    margin: 0;
    padding: 8px;
    border: 1px solid #111;
    background: #fff;
    color: #222;
    box-shadow: 3px 3px 0 #111;
    font: 13px/1.4 Spectral, Georgia, serif;
  }

  :global(.hover-popover.is-open) {
    display: block;
  }

  .champion-popover {
    max-width: min(220px, calc(100vw - 16px));
    white-space: normal;
  }

  .rune-popover {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    width: min(360px, calc(100vw - 16px));
  }

  :global(.rune-popover.is-open) {
    display: grid;
  }

  .rune-tree {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 5px;
  }

  .rune-tree strong,
  .rune-selection {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .rune-tree strong {
    margin-bottom: 3px;
  }

  .rune-selection {
    min-width: 0;
    font-size: 11px;
  }

  .rune-tree img {
    width: 24px;
    height: 24px;
    flex: none;
    object-fit: contain;
  }

  .role-badge {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 1px 5px;
    border: 1px solid #aaa;
    font-size: 11px;
    line-height: 1.3;
  }

  .role-badge img {
    width: 16px;
    height: 16px;
    object-fit: contain;
  }

  .damage-bar {
    display: block;
    height: 5px;
    margin: 3px 0 0 auto;
    border: 1px solid #111;
  }

  .objective-table {
    margin-top: 18px;
  }

  .team-table {
    min-width: 975px;
    table-layout: fixed;
    font-size: 12px;
  }

  .team-table th {
    white-space: normal;
    line-height: 1.2;
  }

  .team-table th:first-child,
  .team-table td:first-child {
    width: 190px;
  }

  .team-table th:nth-child(2),
  .team-table td:nth-child(2) {
    width: 205px;
  }

  .team-table th:not(:first-child):not(:nth-child(2)),
  .team-table td:not(:first-child):not(:nth-child(2)) {
    width: 58px;
  }

  .timeline,
  .purchase-history {
    margin-top: 18px;
  }

  .timeline > summary,
  .purchase-history > summary {
    border: 1px solid #111;
  }

  .timeline > p,
  .purchase-history > p {
    margin: 10px 0;
  }

  .chart-tooltip {
    min-height: 2.5em;
    padding: 8px 10px;
    border-left: 2px solid #111;
    background: #f7f7f7;
    line-height: 1.4;
  }

  summary {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    padding: 12px 16px;
    cursor: pointer;
  }

  .champion-line {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
  }

  .champion-line img,
  .items img,
  .buy img {
    width: 28px;
    height: 28px;
    margin: 0;
    object-fit: cover;
  }

  .match-content {
    border-top: 1px solid #111;
    padding: 8px 16px 16px;
  }

  .table-scroll,
  .chart-scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 18px;
  }

  td,
  th {
    border-bottom: 1px solid #111;
    padding: 7px 6px;
    text-align: right;
    white-space: nowrap;
  }

  td:first-child,
  th:first-child {
    text-align: left;
  }

  .items {
    white-space: normal;
  }

  .team-table .items img {
    width: 22px;
    height: 22px;
    margin: 1px;
  }

  .objective-label,
  .objective-count {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .objective-label {
    justify-content: center;
  }

  .team-table .damage-bar {
    max-width: 42px;
  }

  svg {
    width: 100%;
    min-width: 600px;
    height: auto;
  }

  .chart circle,
  .chart rect,
  .chart path {
    cursor: help;
  }

  .chart circle:focus-visible,
  .chart rect:focus-visible,
  .chart path:focus-visible {
    stroke: #111;
    stroke-width: 2;
  }

  .buy span {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    margin: 4px;
  }

  .squad-editor {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
    margin-top: 12px;
  }

  .error {
    color: #a00;
  }
</style>
