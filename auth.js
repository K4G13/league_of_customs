const crypto = require('crypto');

const E = process.env;
const BASE = (E.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

module.exports = db => {
  let configCache;
  let cache;

  const cfg = async () => {
    if (!configCache) {
      configCache = Object.fromEntries((await db.cfgAll()).map(r => [r.k, r.v]));
    }
    return configCache;
  };

  const cookie = (req, name) =>
    ((req.headers.cookie || '').match(new RegExp('(?:^|; )' + name + '=([^;]+)')) || [])[1];

  const setCookie = (name, value, age) =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${BASE.startsWith('https') ? '; Secure' : ''}`;

  const send = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };

  const dc = async path => {
    const response = await fetch('https://discord.com/api/v10' + path, {
      headers: { Authorization: 'Bot ' + E.DISCORD_BOT_TOKEN },
    });
    if (!response.ok) {
      throw Error('Discord: błąd ' + response.status + ' (sprawdź bota i ID serwera).');
    }
    return response.json();
  };

  async function members() {
    const { guild, role } = await cfg();
    if (!guild || !role) return [];
    if (cache && Date.now() - cache.t < 60000) return cache.list;

    const roles = await dc(`/guilds/${guild}/roles`);
    const selectedRole = roles.find(x => x.name.toLowerCase() === role.toLowerCase());
    if (!selectedRole) throw Error('Nie ma roli „' + role + '” na tym serwerze.');

    const all = [];
    let after = '0';
    let page;
    do {
      page = await dc(`/guilds/${guild}/members?limit=1000&after=${after}`);
      all.push(...page);
      after = page.at(-1)?.user.id;
    } while (page.length === 1000);

    cache = {
      t: Date.now(),
      list: all
        .filter(member => member.roles.includes(selectedRole.id))
        .map(member => ({
          id: member.user.id,
          nick: member.nick || member.user.global_name || member.user.username,
          discordAvatar: member.avatar || member.user.avatar || null,
        })),
    };
    return cache.list;
  }

  async function session(req) {
    const row = await db.sessionGet(cookie(req, 'sid') || '');
    return row?.id || null;
  }

  async function user(req) {
    const id = await session(req);
    if (!id) return null;
    const admin = id === E.ADMIN_ID;
    const memberList = admin ? [] : await members();
    const member = admin || memberList.some(item => item.id === id);
    return { id, admin, member };
  }

  async function memberList() {
    const linked = await db.listUsers();
    const links = Object.fromEntries(linked.map(row => [row.id, row.puuid]));
    let discordMembers = [];

    try {
      discordMembers = await members();
    } catch (error) {
      const config = await cfg();
      if (config.guild || config.role) throw error;
    }

    const byId = new Map(discordMembers.map(member => [member.id, member]));
    for (const row of linked) {
      if (!byId.has(row.id)) {
        byId.set(row.id, { id: row.id, nick: row.nick, discordAvatar: null });
      }
    }

    return [...byId.values()].map(member => ({
      ...member,
      puuid: links[member.id] || null,
    }));
  }

  async function route(req, res, url, body) {
    const query = new URL(req.url, BASE).searchParams;
    const redirect = BASE + '/auth/callback';

    if (url === '/auth/login') {
      const state = crypto.randomBytes(16).toString('hex');
      res.writeHead(302, {
        'Set-Cookie': setCookie('state', state, 600),
        Location: 'https://discord.com/oauth2/authorize?' + new URLSearchParams({
          client_id: E.DISCORD_CLIENT_ID,
          response_type: 'code',
          scope: 'identify',
          redirect_uri: redirect,
          state,
        }),
      });
      res.end();
      return true;
    }

    if (url === '/auth/callback') {
      if (!query.get('state') || query.get('state') !== cookie(req, 'state')) {
        throw Error('Logowanie wygasło, spróbuj ponownie.');
      }

      const tokenResponse = await fetch('https://discord.com/api/v10/oauth2/token', {
        method: 'POST',
        body: new URLSearchParams({
          client_id: E.DISCORD_CLIENT_ID,
          client_secret: E.DISCORD_CLIENT_SECRET,
          grant_type: 'authorization_code',
          code: query.get('code'),
          redirect_uri: redirect,
        }),
      });
      const token = await tokenResponse.json();
      const meResponse = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { Authorization: 'Bearer ' + token.access_token },
      });
      const me = await meResponse.json();
      if (!me.id) throw Error('Discord odrzucił logowanie.');

      const allowed = me.id === E.ADMIN_ID ||
        (await members()).some(member => member.id === me.id);
      if (!allowed) throw Error('Nie masz wymaganej roli na serwerze.');

      await db.upsertUser(me.id, me.global_name || me.username);
      const sid = crypto.randomBytes(32).toString('hex');
      await db.sessionInsert(sid, me.id, Date.now() + 2592e6);
      res.writeHead(302, {
        'Set-Cookie': setCookie('sid', sid, 2592000),
        Location: '/',
      });
      res.end();
      return true;
    }

    if (url === '/auth/logout') {
      await db.sessionDelete(cookie(req, 'sid') || '');
      res.writeHead(302, {
        'Set-Cookie': setCookie('sid', '', 0),
        Location: '/',
      });
      res.end();
      return true;
    }

    if (!url.startsWith('/api/') || (url === '/api/matches' && req.method === 'GET')) {
      return false;
    }

    const u = await user(req);
    if (url === '/api/bootstrap' && req.method === 'GET') {
      const puuidRow = u ? await db.getPuuid(u.id) : null;
      const me = u ? {
        ...u,
        puuid: puuidRow?.puuid,
        ...(u.admin ? await cfg() : {}),
      } : {};
      let list = [];
      let memberError = '';
      if (u?.member) {
        try {
          list = await memberList();
        } catch (error) {
          memberError = error.message;
        }
      }
      const matches = (await db.allMatches()).map(row => ({
        ...JSON.parse(row.data),
        squad: row.squad,
      }));
      send(res, 200, { matches, user: me, members: list, memberError });
      return true;
    }

    if (url === '/api/me') {
      const puuidRow = u ? await db.getPuuid(u.id) : null;
      send(res, 200, u ? {
        ...u,
        puuid: puuidRow?.puuid,
        ...(u.admin ? await cfg() : {}),
      } : {});
      return true;
    }

    if (!u?.member) {
      send(res, 401, { error: 'Zaloguj się przez Discorda (wymagana rola).' });
      return true;
    }

    if (url === '/api/members') {
      send(res, 200, await memberList());
      return true;
    }

    if (url === '/api/link') {
      const data = await body(req);
      try {
        await db.updatePuuid(u.id, data.puuid || null);
      } catch {
        throw Error('To konto LoL ma już ktoś inny.');
      }
      send(res, 200, {});
      return true;
    }

    if (['/api/config', '/api/delete', '/api/unlink'].includes(url) && !u.admin) {
      send(res, 403, { error: 'Tylko administrator.' });
      return true;
    }

    if (url === '/api/config') {
      const data = await body(req);
      await db.setCfg('guild', String(data.guild || '').trim());
      await db.setCfg('role', String(data.role || '').trim());
      configCache = {
        guild: String(data.guild || '').trim(),
        role: String(data.role || '').trim(),
      };
      cache = null;
      const count = (await members()).length;
      send(res, 200, { count, members: await memberList() });
      return true;
    }

    if (url === '/api/unlink') {
      await db.unlinkAll();
      send(res, 200, {});
      return true;
    }

    return false;
  };

  return route;
};
