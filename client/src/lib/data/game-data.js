export function groupSessions(matches) {
  const sessions = [];
  let session;
  let previousEnd = 0;

  for (const match of [...matches].sort((a, b) => a.date - b.date)) {
    if (!session || match.date - previousEnd > 4 * 60 * 60 * 1000) {
      session = { date: match.date, squads: [] };
      sessions.push(session);
    }
    previousEnd = match.date + match.duration * 1000;

    const participantKeys = match.players.map((player) => player.key);
    let squad = match.squad
      ? session.squads.find((item) => item.name === match.squad)
      : session.squads.find(
          (item) =>
            !item.manual &&
            participantKeys.filter((key) => item.keys.includes(key)).length >= 8,
        );

    if (!squad) {
      squad = {
        name: match.squad,
        manual: Boolean(match.squad),
        keys: participantKeys,
        matches: [],
      };
      session.squads.push(squad);
    }
    squad.matches.push(match);
  }

  for (const item of sessions) {
    let number = 0;
    for (const squad of item.squads) {
      if (squad.manual) continue;
      do {
        number += 1;
      } while (item.squads.some((other) => other.name === `Squad ${number}`));
      squad.name = `Squad ${number}`;
    }
  }

  return sessions.reverse();
}

function calculateGame(match, player) {
  const teammates = match.players.filter((other) => other.team === player.team);
  const opponent = player.role
    ? match.players.find(
        (other) => other.team !== player.team && other.role === player.role,
      )
    : null;
  const durationMinutes = match.duration / 60;
  const frameAt15 = match.frames?.[15];
  const kills = (match.events || []).filter(
    (event) => event.type === "CHAMPION_KILL",
  );
  const firstBlood = kills[0];
  const teamKills = teammates.reduce((sum, teammate) => sum + teammate.k, 0);
  const teamDamage = teammates.reduce((sum, teammate) => sum + teammate.dmg, 0);
  const teamVision = teammates.reduce(
    (sum, teammate) => sum + teammate.vision,
    0,
  );
  const participation = teamKills
    ? (player.k + player.a) / teamKills
    : 0;
  const damageShare = teamDamage ? player.dmg / teamDamage : 0;
  const visionShare = teamVision ? player.vision / teamVision : 0;

  const differenceAt15 = (field) =>
    frameAt15 && opponent
      ? frameAt15[field][player.pid] - frameAt15[field][opponent.pid]
      : null;

  const soloKills = kills.filter(
    (event) =>
      event.killerId === player.pid &&
      !event.assistingParticipantIds?.length,
  ).length;
  const score =
    (30 * Math.min((player.k + player.a) / Math.max(player.d, 1), 6)) / 6 +
    30 * participation +
    25 * Math.min(Math.max(damageShare, visionShare) / 0.35, 1) +
    (player.win ? 15 : 0);

  return {
    match,
    player,
    minutes: durationMinutes,
    participation,
    goldShare:
      teammates.reduce((sum, teammate) => sum + teammate.gold, 0) > 0
        ? player.gold /
          teammates.reduce((sum, teammate) => sum + teammate.gold, 0)
        : 0,
    damageShare,
    killsPerDeath: (player.k + player.a) / Math.max(player.d, 1),
    csAt15: differenceAt15("c"),
    goldAt15: differenceAt15("g"),
    xpAt15: differenceAt15("x"),
    firstBlood: firstBlood
      ? Number(
          firstBlood.killerId === player.pid ||
            firstBlood.assistingParticipantIds?.includes(player.pid),
        )
      : 0,
    firstBloodDeath: Number(firstBlood?.victimId === player.pid),
    soloKills,
    score,
  };
}

export function rankPlayers(matches) {
  const playersByKey = new Map();

  for (const match of matches) {
    for (const player of match.players) {
      let entry = playersByKey.get(player.key);
      if (!entry) {
        entry = {
          key: player.key,
          name: player.name,
          avatar: player.avatar,
          games: [],
        };
        playersByKey.set(player.key, entry);
      }

      entry.name = player.name;
      entry.avatar = player.avatar;
      entry.games.push(calculateGame(match, player));
    }
  }

  return [...playersByKey.values()]
    .map((player) => ({
      ...player,
      rating:
        (player.games.reduce((sum, game) => sum + game.score, 0) + 250) /
        (player.games.length + 5),
    }))
    .sort((a, b) => b.rating - a.rating);
}

export function percentage(value) {
  return `${(value * 100).toFixed(1)}%`;
}

export function killsDeathsAssists(games) {
  const totals = games.reduce(
    (sum, game) => ({
      kills: sum.kills + game.player.k,
      deaths: sum.deaths + game.player.d,
      assists: sum.assists + game.player.a,
    }),
    { kills: 0, deaths: 0, assists: 0 },
  );

  return ((totals.kills + totals.assists) / Math.max(totals.deaths, 1)).toFixed(
    1,
  );
}

export function averagePerMinute(games, field) {
  const minutes = games.reduce((sum, game) => sum + game.minutes, 0);
  const total = games.reduce(
    (sum, game) => sum + (game.player[field] || 0),
    0,
  );

  return minutes ? (total / minutes).toFixed(2) : "0.00";
}

export function average(games, selector) {
  return games.length
    ? games.reduce((sum, game) => sum + selector(game), 0) / games.length
    : 0;
}
