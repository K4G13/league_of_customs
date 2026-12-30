import crypto from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import type { Member, User } from '#lib/types.js';
import type { Database } from './db/types.js';

interface DiscordRole {
	id: string;
	name: string;
}

interface DiscordMember {
	nick?: string | null;
	avatar?: string | null;
	roles: string[];
	user: {
		id: string;
		username: string;
		global_name?: string | null;
		avatar?: string | null;
	};
}

interface DiscordUserMe {
	id?: string;
	username?: string;
	global_name?: string | null;
	avatar?: string | null;
}

interface MemberCache {
	timestamp: number;
	list: Omit<Member, 'puuid'>[];
}

const MEMBERS_CACHE_TTL_MS = 60_000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;
const STATE_MAX_AGE_S = 600;

let configCache: Record<string, string> | null = null;
let membersCache: MemberCache | null = null;

function getBaseUrl(): string {
	return (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
}

function getCookieOptions(maxAge: number) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: getBaseUrl().startsWith('https'),
		maxAge,
	};
}

function buildDiscordAvatarUrl(
	guildId: string,
	userId: string,
	guildAvatar: string | null | undefined,
	userAvatar: string | null | undefined,
): string | null {
	if (guildAvatar) {
		const ext = guildAvatar.startsWith('a_') ? 'gif' : 'png';
		return `https://cdn.discordapp.com/guilds/${guildId}/users/${userId}/avatars/${guildAvatar}.${ext}?size=64`;
	}
	if (userAvatar) {
		const ext = userAvatar.startsWith('a_') ? 'gif' : 'png';
		return `https://cdn.discordapp.com/avatars/${userId}/${userAvatar}.${ext}?size=64`;
	}
	return null;
}

async function discordBotGet<T>(apiPath: string): Promise<T> {
	const token = process.env.DISCORD_BOT_TOKEN;
	if (!token) {
		throw new Error('Brak zmiennej środowiskowej DISCORD_BOT_TOKEN.');
	}
	const response = await fetch(`https://discord.com/api/v10${apiPath}`, {
		headers: { Authorization: `Bot ${token}` },
	});
	if (!response.ok) {
		throw new Error(`Discord: błąd ${response.status} (sprawdź bota i ID serwera).`);
	}
	return (await response.json()) as T;
}

export async function getConfig(db: Database): Promise<Record<string, string>> {
	if (!configCache) {
		configCache = Object.fromEntries((await db.cfgAll()).map((row) => [row.k, row.v]));
	}
	return configCache;
}

export async function saveConfig(
	db: Database,
	guild: string,
	role: string,
): Promise<{ count: number; members: Member[] }> {
	const trimmedGuild = guild.trim();
	const trimmedRole = role.trim();
	await db.setCfg('guild', trimmedGuild);
	await db.setCfg('role', trimmedRole);
	configCache = { guild: trimmedGuild, role: trimmedRole };
	membersCache = null;

	const count = (await fetchDiscordRoleMembers(db)).length;
	return { count, members: await getMemberList(db) };
}

export async function fetchDiscordRoleMembers(db: Database): Promise<Omit<Member, 'puuid'>[]> {
	const { guild, role } = await getConfig(db);
	if (!guild || !role) return [];
	if (membersCache && Date.now() - membersCache.timestamp < MEMBERS_CACHE_TTL_MS) {
		return membersCache.list;
	}

	const roles = await discordBotGet<DiscordRole[]>(`/guilds/${guild}/roles`);
	const selectedRole = roles.find((item) => item.name.toLowerCase() === role.toLowerCase());
	if (!selectedRole) {
		throw new Error(`Nie ma roli „${role}” na tym serwerze.`);
	}

	const all: DiscordMember[] = [];
	let after = '0';
	let page: DiscordMember[];

	do {
		page = await discordBotGet<DiscordMember[]>(`/guilds/${guild}/members?limit=1000&after=${after}`);
		all.push(...page);
		after = page.at(-1)?.user.id ?? '';
	} while (page.length === 1000 && after);

	const list = all
		.filter((member) => member.roles.includes(selectedRole.id))
		.map((member) => ({
			id: member.user.id,
			nick: member.nick || member.user.global_name || member.user.username,
			discordAvatar: member.user.avatar ?? null,
			avatarUrl: buildDiscordAvatarUrl(guild, member.user.id, member.avatar, member.user.avatar),
		}));

	membersCache = { timestamp: Date.now(), list };
	return list;
}

export async function getMemberList(db: Database): Promise<Member[]> {
	const linked = await db.listUsers();
	const links = Object.fromEntries(linked.map((row) => [row.id, row.puuid]));
	let discordMembers: Omit<Member, 'puuid'>[] = [];

	try {
		discordMembers = await fetchDiscordRoleMembers(db);
	} catch (error) {
		const config = await getConfig(db);
		if (config.guild || config.role) throw error;
	}

	const byId = new Map<string, Omit<Member, 'puuid'>>(
		discordMembers.map((member) => [member.id, member]),
	);

	for (const row of linked) {
		if (!byId.has(row.id)) {
			byId.set(row.id, {
				id: row.id,
				nick: row.nick,
				discordAvatar: null,
				avatarUrl: null,
			});
		}
	}

	return [...byId.values()].map((member) => ({
		...member,
		puuid: links[member.id] ?? null,
	}));
}

export async function getSessionUser(db: Database, cookies: Cookies): Promise<User | null> {
	const token = cookies.get('sid') ?? '';
	if (!token) return null;

	const session = await db.sessionGet(token);
	if (!session?.id) return null;

	const admin = session.id === process.env.ADMIN_ID;
	const roleMembers = admin ? [] : await fetchDiscordRoleMembers(db);
	const member = admin || roleMembers.some((item) => item.id === session.id);
	const puuidRow = await db.getPuuid(session.id);

	return {
		id: session.id,
		admin,
		member,
		puuid: puuidRow?.puuid ?? null,
		...(admin ? await getConfig(db) : {}),
	};
}

export function createOAuthRedirectUrl(cookies: Cookies): string {
	const clientId = process.env.DISCORD_CLIENT_ID;
	if (!clientId) {
		throw new Error('Brak zmiennej środowiskowej DISCORD_CLIENT_ID.');
	}

	const state = crypto.randomBytes(16).toString('hex');
	cookies.set('state', state, getCookieOptions(STATE_MAX_AGE_S));

	const params = new URLSearchParams({
		client_id: clientId,
		response_type: 'code',
		scope: 'identify',
		redirect_uri: `${getBaseUrl()}/auth/callback`,
		state,
	});

	return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export async function completeOAuthCallback(
	db: Database,
	url: URL,
	cookies: Cookies,
): Promise<void> {
	const state = url.searchParams.get('state');
	const code = url.searchParams.get('code');

	if (!state || state !== cookies.get('state')) {
		throw new Error('Logowanie wygasło, spróbuj ponownie.');
	}
	if (!code) {
		throw new Error('Brak kodu autoryzacji z Discorda.');
	}

	const clientId = process.env.DISCORD_CLIENT_ID;
	const clientSecret = process.env.DISCORD_CLIENT_SECRET;
	if (!clientId || !clientSecret) {
		throw new Error('Brak danych OAuth Discorda w zmiennych środowiskowych.');
	}

	const tokenResponse = await fetch('https://discord.com/api/v10/oauth2/token', {
		method: 'POST',
		body: new URLSearchParams({
			client_id: clientId,
			client_secret: clientSecret,
			grant_type: 'authorization_code',
			code,
			redirect_uri: `${getBaseUrl()}/auth/callback`,
		}),
	});
	const tokenData = (await tokenResponse.json()) as { access_token?: string };
	if (!tokenData.access_token) {
		throw new Error('Discord odrzucił wymianę tokenu.');
	}

	const meResponse = await fetch('https://discord.com/api/v10/users/@me', {
		headers: { Authorization: `Bearer ${tokenData.access_token}` },
	});
	const me = (await meResponse.json()) as DiscordUserMe;
	if (!me.id) {
		throw new Error('Discord odrzucił logowanie.');
	}

	await db.upsertUser(me.id, me.global_name || me.username || 'Użytkownik Discord');

	const sid = crypto.randomBytes(32).toString('hex');
	await db.sessionInsert(sid, me.id, Date.now() + SESSION_TTL_MS);
	cookies.set('sid', sid, getCookieOptions(SESSION_MAX_AGE_S));
	cookies.delete('state', { path: '/' });
}

export async function clearSession(db: Database, cookies: Cookies): Promise<void> {
	const sid = cookies.get('sid') ?? '';
	if (sid) {
		await db.sessionDelete(sid);
	}
	cookies.set('sid', '', getCookieOptions(0));
}
