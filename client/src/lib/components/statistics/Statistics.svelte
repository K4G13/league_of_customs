<script>
  import { ArrowLeft } from "@lucide/svelte";
  import PlayerIdentity from "../shared/PlayerIdentity.svelte";
  import MatchCard from "../matches/MatchCard.svelte";
  import SortableHeader from "../shared/SortableHeader.svelte";
  import { nextSort, sortRows } from "../../data/sorting.js";
  import {
    average,
    averagePerMinute,
    killsDeathsAssists,
    percentage,
    rankPlayers,
  } from "../../data/game-data.js";

  let {
    matches,
    members,
    version,
    champions,
    runes = {},
    selectedPlayerKey,
    onSelectPlayer,
  } = $props();

  const ranking = $derived(
    rankPlayers(matches).map((player, index) => ({
      ...player,
      place: index + 1,
    })),
  );
  let rankingSortField = $state("rating");
  let rankingSortDirection = $state("desc");
  let championSortField = $state("games");
  let championSortDirection = $state("desc");
  let historySortField = $state("date");
  let historySortDirection = $state("desc");
  let expandedMatchId = $state(null);
  const selectedPlayer = $derived(
    ranking.find((player) => player.key === selectedPlayerKey),
  );
  const selectedGames = $derived(selectedPlayer?.games || []);
  const selectedWins = $derived(
    selectedGames.filter((game) => game.player.win).length,
  );
  const sortedRanking = $derived(
    sortRows(ranking, rankingSortField, rankingSortDirection, (player, field) => {
      if (field === "games") return player.games.length;
      if (field === "winRate") return winRatio(player.games);
      if (field === "kda") return Number(killsDeathsAssists(player.games));
      return player[field];
    }),
  );
  const sortedChampionRows = $derived(
    sortRows(
      gamesForChampion(selectedGames),
      championSortField,
      championSortDirection,
      ([championId, games], field) => {
        if (field === "champion") return championName(championId);
        if (field === "games") return games.length;
        if (field === "winRate") return winRatio(games);
        if (field === "kda") return Number(killsDeathsAssists(games));
        return championId;
      },
    ),
  );
  const sortedPlayerGames = $derived(
    sortRows(
      selectedGames,
      historySortField,
      historySortDirection,
      (game, field) => {
        if (field === "champion") return championName(game.player.champ);
        if (field === "result") return Number(game.player.win);
        if (field === "kda") {
          return (
            (game.player.k + game.player.a) / Math.max(game.player.d, 1)
          );
        }
        if (field === "date") return game.match.date;
        return game.player[field];
      },
    ),
  );

  function changeRankingSort(field) {
    const next = nextSort(field, rankingSortField, rankingSortDirection);
    rankingSortField = next.field;
    rankingSortDirection = next.direction;
  }

  function changeChampionSort(field) {
    const next = nextSort(field, championSortField, championSortDirection);
    championSortField = next.field;
    championSortDirection = next.direction;
  }

  function changeHistorySort(field) {
    const next = nextSort(field, historySortField, historySortDirection);
    historySortField = next.field;
    historySortDirection = next.direction;
  }

  function toggleMatchDetails(matchId) {
    expandedMatchId = expandedMatchId === matchId ? null : matchId;
  }

  function sum(games, selector) {
    return games.reduce((total, game) => total + selector(game), 0);
  }

  function bestGame(games, selector) {
    return games.reduce((best, game) =>
      selector(game) > selector(best) ? game : best,
    );
  }

  function gamesForChampion(games) {
    const championsPlayed = new Map();
    for (const game of games) {
      const championId = game.player.champ;
      const entries = championsPlayed.get(championId) || [];
      entries.push(game);
      championsPlayed.set(championId, entries);
    }

    return [...championsPlayed.entries()].sort(
      (a, b) => b[1].length - a[1].length,
    );
  }

  function winRate(games) {
    return percentage(winRatio(games));
  }

  function winRatio(games) {
    if (!games.length) return 0;
    const wins = games.filter((game) => game.player.win).length;
    return wins / games.length;
  }

  function earlyGameDifference(games, field) {
    const available = games
      .map((game) => game[field])
      .filter((value) => value !== null);
    if (!available.length) return "-";

    const difference =
      available.reduce((total, value) => total + value, 0) / available.length;
    return `${difference > 0 ? "+" : ""}${difference.toFixed(1)}`;
  }

  function bestRecord(games, selector, result) {
    const best = bestGame(games, selector);
    return { best, result: result(best) };
  }

  function recordText(games, selector, result) {
    const record = bestRecord(games, selector, result);
    return `${record.result} · ${new Date(record.best.match.date).toLocaleDateString("pl")}`;
  }

  function championName(championId) {
    return champions[championId]?.name || championId;
  }

  function championImage(championId) {
    const champion = champions[championId];
    return champion && version
      ? `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/en_us/v1/champion-icons/${champion.key}.png`
      : "";
  }
</script>

<section>
  {#if selectedPlayer}
    <button class="back-button button-with-icon" onclick={() => onSelectPlayer(null)}>
      <ArrowLeft size={16} aria-hidden="true" />
      Wróć do rankingu
    </button>
    <h2>
      <PlayerIdentity
        player={selectedPlayer}
        {members}
        {version}
      />
    </h2>
    <p>
      Bilans: {selectedWins}W {selectedGames.length - selectedWins}L · Win rate: {winRate(selectedGames)} ·
      KDA: {killsDeathsAssists(selectedGames)} · Punkty: {selectedPlayer.rating.toFixed(1)}
    </p>

    <div class="statistics-grid">
      <div class="box">
        <h3>Ogólne</h3>
        <table>
          <tbody>
            <tr><th>CS/min</th><td>{averagePerMinute(selectedGames, "cs")}</td></tr>
            <tr><th>Złoto/min</th><td>{averagePerMinute(selectedGames, "gold")}</td></tr>
            <tr><th>Udział w złocie</th><td>{percentage(average(selectedGames, (game) => game.goldShare))}</td></tr>
            <tr><th>Udział w zabójstwach</th><td>{percentage(average(selectedGames, (game) => game.participation))}</td></tr>
            <tr><th>Obrażenia</th><td>{percentage(average(selectedGames, (game) => game.damageShare))}</td></tr>
          </tbody>
        </table>
      </div>

      <div class="box">
        <h3>Early game · 15 min</h3>
        <table>
          <tbody>
            <tr><th>Różnica CS</th><td>{earlyGameDifference(selectedGames, "csAt15")}</td></tr>
            <tr><th>Różnica złota</th><td>{earlyGameDifference(selectedGames, "goldAt15")}</td></tr>
            <tr><th>Różnica XP</th><td>{earlyGameDifference(selectedGames, "xpAt15")}</td></tr>
            <tr><th>Udział w first blood</th><td>{percentage(average(selectedGames, (game) => game.firstBlood))}</td></tr>
            <tr><th>Śmierć przy first blood</th><td>{percentage(average(selectedGames, (game) => game.firstBloodDeath))}</td></tr>
          </tbody>
        </table>
      </div>

      <div class="box">
        <h3>Rekordy</h3>
        <table>
          <tbody>
            <tr>
              <th>Najlepsze KDA</th>
              <td>{recordText(selectedGames, (game) => game.killsPerDeath, (game) => `${game.player.k}/${game.player.d}/${game.player.a}`)}</td>
            </tr>
            <tr>
              <th>Obrażenia/min</th>
              <td>{recordText(selectedGames, (game) => game.player.dmg / game.minutes, (game) => (game.player.dmg / game.minutes).toFixed(1))}</td>
            </tr>
            <tr>
              <th>CS/min</th>
              <td>{recordText(selectedGames, (game) => game.player.cs / game.minutes, (game) => (game.player.cs / game.minutes).toFixed(1))}</td>
            </tr>
            <tr>
              <th>Wizja/min</th>
              <td>{recordText(selectedGames, (game) => game.player.vision / game.minutes, (game) => (game.player.vision / game.minutes).toFixed(1))}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="box">
        <h3>Agresja i wizja</h3>
        <table>
          <tbody>
            <tr><th>Obrażenia/min</th><td>{averagePerMinute(selectedGames, "dmg")}</td></tr>
            <tr><th>Udział w obrażeniach</th><td>{percentage(average(selectedGames, (game) => game.damageShare))}</td></tr>
            <tr><th>K+A/min</th><td>{(sum(selectedGames, (game) => game.player.k + game.player.a) / sum(selectedGames, (game) => game.minutes)).toFixed(2)}</td></tr>
            <tr><th>Solo kille</th><td>{sum(selectedGames, (game) => game.soloKills)}</td></tr>
            <tr><th>Pentakille</th><td>{sum(selectedGames, (game) => game.player.penta)}</td></tr>
            <tr><th>Wardy/min</th><td>{averagePerMinute(selectedGames, "wards")}</td></tr>
            <tr><th>Control wardy/min</th><td>{averagePerMinute(selectedGames, "pinks")}</td></tr>
            <tr><th>Zniszczone wardy/min</th><td>{averagePerMinute(selectedGames, "cleared")}</td></tr>
          </tbody>
        </table>
      </div>

      <div class="box champion-table">
        <h3>Championi</h3>
        <table>
          <thead>
            <tr>
              <th><SortableHeader field="champion" label="Bohater" sortField={championSortField} sortDirection={championSortDirection} onSort={changeChampionSort} /></th>
              <th><SortableHeader field="games" label="Gry" sortField={championSortField} sortDirection={championSortDirection} onSort={changeChampionSort} /></th>
              <th><SortableHeader field="winRate" label="Win rate" sortField={championSortField} sortDirection={championSortDirection} onSort={changeChampionSort} /></th>
              <th><SortableHeader field="kda" label="KDA" sortField={championSortField} sortDirection={championSortDirection} onSort={changeChampionSort} /></th>
            </tr>
          </thead>
          <tbody>
            {#each sortedChampionRows as [championId, championGames] (championId)}
              <tr>
                <td>
                  {#if championImage(championId)}
                    <img class="champion-icon" src={championImage(championId)} alt="" />
                  {/if}
                  {championName(championId)}
                </td>
                <td>{championGames.length}</td>
                <td>{winRate(championGames)}</td>
                <td>{killsDeathsAssists(championGames)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>

    <h3>Historia meczów gracza</h3>
    <div class="table-scroll">
      <table class="player-history-table">
        <thead>
          <tr>
            <th><SortableHeader field="date" label="Data" sortField={historySortField} sortDirection={historySortDirection} onSort={changeHistorySort} /></th>
            <th><SortableHeader field="champion" label="Bohater" sortField={historySortField} sortDirection={historySortDirection} onSort={changeHistorySort} /></th>
            <th><SortableHeader field="result" label="Wynik" sortField={historySortField} sortDirection={historySortDirection} onSort={changeHistorySort} /></th>
            <th><SortableHeader field="kda" label="K/D/A" sortField={historySortField} sortDirection={historySortDirection} onSort={changeHistorySort} /></th>
            <th><SortableHeader field="cs" label="CS" sortField={historySortField} sortDirection={historySortDirection} onSort={changeHistorySort} /></th>
            <th><SortableHeader field="gold" label="Złoto" sortField={historySortField} sortDirection={historySortDirection} onSort={changeHistorySort} /></th>
            <th><SortableHeader field="dmg" label="Obrażenia" sortField={historySortField} sortDirection={historySortDirection} onSort={changeHistorySort} /></th>
            <th>Szczegóły</th>
          </tr>
        </thead>
        <tbody>
          {#each sortedPlayerGames as game (game.match.id)}
            <tr>
              <td>{new Date(game.match.date).toLocaleString("pl")}</td>
              <td>
                {#if championImage(game.player.champ)}
                  <img
                    class="champion-icon"
                    src={championImage(game.player.champ)}
                    alt=""
                    title={championName(game.player.champ)}
                  />
                {/if}
                {championName(game.player.champ)}
              </td>
              <td>{game.player.win ? "Wygrana" : "Przegrana"}</td>
              <td>{game.player.k}/{game.player.d}/{game.player.a}</td>
              <td>{game.player.cs}</td>
              <td>{game.player.gold}</td>
              <td>{game.player.dmg}</td>
              <td>
                <button
                  class="match-details-toggle"
                  aria-expanded={expandedMatchId === game.match.id}
                  onclick={() => toggleMatchDetails(game.match.id)}
                >
                  {expandedMatchId === game.match.id ? "Zamknij" : "Otwórz"}
                </button>
              </td>
            </tr>
            {#if expandedMatchId === game.match.id}
              <tr class="expanded-match-row">
                <td colspan="8">
                  <MatchCard
                    match={game.match}
                    {members}
                    {version}
                    {champions}
                    {runes}
                    readOnly={true}
                    focusPlayerKey={selectedPlayer.key}
                    {onSelectPlayer}
                  />
                </td>
              </tr>
            {/if}
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <h2>Ranking</h2>
    <p>
      Ocena 0–100: KDA 30 pkt, udział w zabójstwach 30 pkt, obrażenia lub
      wizja 25 pkt, wygrana 15 pkt. Przy małej liczbie gier wynik jest
      wyrównywany do 50.
    </p>

    <div class="table-scroll">
      <table>
        <thead>
          <tr>
            <th><SortableHeader field="name" label="Gracz" sortField={rankingSortField} sortDirection={rankingSortDirection} onSort={changeRankingSort} /></th>
            <th><SortableHeader field="place" label="Miejsce" sortField={rankingSortField} sortDirection={rankingSortDirection} onSort={changeRankingSort} /></th>
            <th><SortableHeader field="rating" label="Punkty" sortField={rankingSortField} sortDirection={rankingSortDirection} onSort={changeRankingSort} /></th>
            <th><SortableHeader field="games" label="Mecze" sortField={rankingSortField} sortDirection={rankingSortDirection} onSort={changeRankingSort} /></th>
            <th><SortableHeader field="winRate" label="Win rate" sortField={rankingSortField} sortDirection={rankingSortDirection} onSort={changeRankingSort} /></th>
            <th><SortableHeader field="kda" label="KDA" sortField={rankingSortField} sortDirection={rankingSortDirection} onSort={changeRankingSort} /></th>
          </tr>
        </thead>
        <tbody>
          {#each sortedRanking as player (player.key)}
            <tr>
              <td>
                <PlayerIdentity
                  player={player}
                  {members}
                  {version}
                  onSelect={onSelectPlayer}
                />
              </td>
              <td>{player.place}</td>
              <td>{player.rating.toFixed(1)}</td>
              <td>{player.games.length}</td>
              <td>{winRate(player.games)}</td>
              <td>{killsDeathsAssists(player.games)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</section>

<style>
  h2 {
    display: flex;
    align-items: center;
    gap: 16px;
    margin: 32px 0 8px;
  }

  .back-button,
  button {
    padding: 9px 16px;
    border: 1px solid #111;
    background: #fff;
    color: inherit;
    font: inherit;
    cursor: pointer;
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
    text-align: right;
    white-space: nowrap;
  }

  th:first-child,
  td:first-child {
    text-align: left;
  }

  .statistics-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr));
    gap: 16px;
    align-items: start;
  }

  .box {
    padding: 8px 12px;
    border: 1px solid #111;
    overflow-x: auto;
  }

  h3 {
    margin: 10px 0;
  }

  .champion-icon {
    width: 28px;
    height: 28px;
    margin-right: 8px;
    vertical-align: middle;
  }

  .player-history-table {
    margin-top: 8px;
  }

  .expanded-match-row > td {
    padding: 8px;
    white-space: normal;
  }

  .match-details-toggle {
    padding: 4px 8px;
  }

  .champion-table .champion-icon {
    width: 28px;
    height: 28px;
    vertical-align: middle;
  }
</style>
