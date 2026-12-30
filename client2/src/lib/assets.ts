export function discordDefaultAvatarUrl(userId?: string | null): string {
	if (userId && /^\d+$/.test(userId)) {
		const index = (BigInt(userId) >> 22n) % 6n;
		return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
	}

	return 'https://cdn.discordapp.com/embed/avatars/0.png';
}

export function discordAvatarUrl(userId: string, avatarHash?: string | null): string {
	if (avatarHash) {
		const extension = avatarHash.startsWith('a_') ? 'gif' : 'png';
		return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${extension}?size=64`;
	}

	return discordDefaultAvatarUrl(userId);
}

export function championIconUrl(championId: number): string {
	return `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/en_us/v1/champion-icons/${championId}.png`;
}

export function profileIconUrl(version: string, iconId?: number | null): string | null {
	if (!version || iconId == null) return null;
	return `https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${iconId}.png`;
}

export function itemIconUrl(version: string, itemId?: number | null): string | null {
	if (!version || !itemId) return null;
	return `https://ddragon.leagueoflegends.com/cdn/${version}/img/item/${itemId}.png`;
}

export function runeIconUrl(iconPath?: string | null): string | null {
	if (!iconPath) return null;
	return `https://ddragon.leagueoflegends.com/cdn/img/${iconPath}`;
}

const ROLE_ASSETS: Record<string, string> = {
	TOP: 'top',
	JUNGLE: 'jungle',
	MID: 'middle',
	BOT: 'bottom',
	SUPPORT: 'utility',
};

export function roleIconUrl(role?: string): string | null {
	if (!role) return null;
	const asset = ROLE_ASSETS[role];
	if (!asset) return null;
	return `https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/svg/position-${asset}.svg`;
}

export const ROLE_LABELS: Record<string, string> = {
	TOP: 'Top',
	JUNGLE: 'Jungle',
	MID: 'Mid',
	BOT: 'Bot',
	SUPPORT: 'Support',
};
