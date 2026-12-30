import { goto } from "$app/navigation";
import { requestConnector, requestJson } from "$lib/data/api.js";
import { rankPlayers } from "$lib/data/game-data.js";

export const app = $state({
  currentUser: {},
  requiredRole: "",
  previewMode: "actual",
  theme: "light",
  playerDisplayMode: "league",
  preferencesError: "",
  matches: [],
  members: [],
  memberError: "",
  selectedPlayerKey: null,
  loading: true,
  loadError: "",
  busy: false,
  historyStatus: "",
  version: "",
  champions: {},
  runes: {},
});

const playerDisplayModes = new Set(["league", "discord", "both"]);

export function loadLocalPreferences() {
  try {
    const theme = localStorage.getItem("customy5v5.theme");
    const playerDisplayMode = localStorage.getItem(
      "customy5v5.playerDisplayMode",
    );

    if (theme === "dark" || theme === "light") app.theme = theme;
    if (playerDisplayModes.has(playerDisplayMode)) {
      app.playerDisplayMode = playerDisplayMode;
    }
  } catch (error) {
    app.preferencesError = `Nie udało się wczytać ustawień wyglądu: ${error.message}`;
  }

  document.documentElement.dataset.theme = app.theme;
}

export function setPlayerDisplayMode(mode) {
  if (!playerDisplayModes.has(mode)) {
    throw new Error("Nieprawidłowy tryb wyświetlania graczy.");
  }

  try {
    localStorage.setItem("customy5v5.playerDisplayMode", mode);
  } catch (error) {
    throw new Error(`Nie udało się zapisać ustawienia: ${error.message}`);
  }

  app.playerDisplayMode = mode;
  app.preferencesError = "";
}

export function setTheme(theme) {
  if (theme !== "light" && theme !== "dark") {
    throw new Error("Nieprawidłowy motyw aplikacji.");
  }

  try {
    localStorage.setItem("customy5v5.theme", theme);
  } catch (error) {
    throw new Error(`Nie udało się zapisać motywu: ${error.message}`);
  }

  app.theme = theme;
  app.preferencesError = "";
  document.documentElement.dataset.theme = theme;
}

export function getViewUser() {
  if (app.previewMode === "guest") return {};
  if (app.previewMode === "member") {
    const previewMember =
      app.members.find((member) => member.id !== app.currentUser.id) || null;
    return {
      id: previewMember?.id || "preview-member",
      member: true,
      admin: false,
      puuid: previewMember?.puuid || null,
    };
  }
  return app.currentUser;
}

let applicationPromise;

export function loadApplication() {
  if (applicationPromise) return applicationPromise;

  app.loading = true;
  app.loadError = "";
  app.memberError = "";

  applicationPromise = (async () => {
    try {
      const application = await requestJson("/api/bootstrap");
      app.matches = application.matches;
      app.currentUser = application.user;
      app.members = application.members;
      app.memberError = application.memberError;
      app.requiredRole = application.requiredRole || "";
    } catch (error) {
      app.loadError = error.message;
    } finally {
      app.loading = false;
      applicationPromise = null;
    }
  })();

  return applicationPromise;
}

let championPromise;

export function loadChampionData() {
  if (championPromise) return championPromise;

  championPromise = (async () => {
    try {
      const versionsResponse = await fetch(
        "https://ddragon.leagueoflegends.com/api/versions.json",
      );
      if (!versionsResponse.ok) {
        throw new Error(`Błąd HTTP ${versionsResponse.status}.`);
      }

      const versions = await versionsResponse.json();
      app.version = versions[0] || "";
      if (!app.version) {
        throw new Error("Nie udało się pobrać wersji danych League of Legends.");
      }

      const championsResponse = await fetch(
        `https://ddragon.leagueoflegends.com/cdn/${app.version}/data/pl_PL/champion.json`,
      );
      if (!championsResponse.ok) {
        throw new Error(`Błąd HTTP ${championsResponse.status}.`);
      }

      const championData = await championsResponse.json();
      app.champions = Object.fromEntries(
        Object.values(championData.data).map((champion) => [
          champion.key,
          champion,
        ]),
      );

      const runesResponse = await fetch(
        `https://ddragon.leagueoflegends.com/cdn/${app.version}/data/pl_PL/runesReforged.json`,
      );
      if (!runesResponse.ok) {
        throw new Error(`Błąd HTTP ${runesResponse.status} podczas pobierania run.`);
      }

      const runeTrees = await runesResponse.json();
      app.runes = Object.fromEntries(
        runeTrees
          .flatMap((tree) => [
            tree,
            ...tree.slots.flatMap((slot) => slot.runes),
          ])
          .map((rune) => [rune.id, rune]),
      );
    } catch (error) {
      app.historyStatus = `Nie udało się pobrać danych League of Legends: ${error.message}`;
    }
  })();

  return championPromise;
}

function ensureNotPreviewing() {
  if (app.previewMode !== "actual") {
    throw new Error("Zmiany są wyłączone w trybie podglądu.");
  }
}

function storeMatch(match) {
  const previousMatch = app.matches.find(
    (savedMatch) => String(savedMatch.id) === String(match.id),
  );

  app.matches = [
    ...app.matches.filter(
      (savedMatch) => String(savedMatch.id) !== String(match.id),
    ),
    { ...match, squad: match.squad ?? previousMatch?.squad ?? null },
  ];
}

async function addGame(gameId) {
  const game = await requestConnector(`/game/${gameId}`);
  return requestJson("/api/matches", game);
}

export async function importMatch(rawMatchId) {
  try {
    ensureNotPreviewing();
  } catch (error) {
    app.historyStatus = error.message;
    return;
  }

  const gameId = rawMatchId.replace(/^\D+\d_/, "");
  if (!/^\d+$/.test(gameId)) {
    app.historyStatus = "Wpisz prawidłowe ID meczu.";
    return;
  }

  app.busy = true;
  app.historyStatus = "Pobieram mecz…";
  try {
    storeMatch(await addGame(gameId));
    app.historyStatus = `Dodano mecz ${gameId}.`;
  } catch (error) {
    app.historyStatus = error.message;
  } finally {
    app.busy = false;
  }
}

export async function importRecentMatches() {
  app.busy = true;
  app.historyStatus = "Szukam customów w kliencie League of Legends…";

  try {
    ensureNotPreviewing();
    const foundGames = await requestConnector("/games");
    const existingIds = new Set(
      app.matches
        .filter((match) => match.v === 5 && match.events)
        .map((match) => String(match.id)),
    );
    const newGames = foundGames.filter(
      (game) => !existingIds.has(String(game.id)),
    );

    for (let index = 0; index < newGames.length; index += 1) {
      app.historyStatus = `Dodaję mecz ${index + 1} z ${newGames.length}…`;
      storeMatch(await addGame(String(newGames[index].id)));
    }

    app.historyStatus = `Wykryto customów: ${foundGames.length}. Dodano nowych: ${newGames.length}.`;
  } catch (error) {
    app.historyStatus = error.message;
  } finally {
    app.busy = false;
  }
}

export async function saveSquad(matchId, squadName) {
  ensureNotPreviewing();
  await requestJson("/api/squad", { id: matchId, squad: squadName });
  app.matches = app.matches.map((match) =>
    String(match.id) === String(matchId)
      ? { ...match, squad: squadName || null }
      : match,
  );
}

export async function saveLinkedAccount(puuid) {
  ensureNotPreviewing();
  await requestJson("/api/link", { puuid: puuid || null });
  app.currentUser = { ...app.currentUser, puuid: puuid || null };
  app.members = app.members.map((member) =>
    member.id === app.currentUser.id
      ? { ...member, puuid: puuid || null }
      : member,
  );
}

export async function saveDiscordConfig(guild, role) {
  ensureNotPreviewing();
  const result = await requestJson("/api/config", { guild, role });
  app.currentUser = { ...app.currentUser, guild, role };
  app.members = result.members;
  return result;
}

export async function unlinkAccounts() {
  ensureNotPreviewing();
  await requestJson("/api/unlink", {});
  app.currentUser = { ...app.currentUser, puuid: null };
  app.members = app.members.map((member) => ({ ...member, puuid: null }));
}

export async function deleteMatch(matchId) {
  ensureNotPreviewing();
  await requestJson("/api/delete", { id: matchId });
  app.matches = app.matches.filter(
    (match) => String(match.id) !== String(matchId),
  );
}

export async function deleteAllMatches() {
  ensureNotPreviewing();
  await requestJson("/api/delete", { all: true });
  app.matches = [];
}

export async function refreshMembers() {
  try {
    app.members = await requestJson("/api/members");
    app.memberError = "";
  } catch (error) {
    app.memberError = error.message;
    throw error;
  }
}

export async function showPlayerStatistics(playerKey) {
  app.selectedPlayerKey = playerKey;
  if (playerKey) await goto("/statistics");
}
