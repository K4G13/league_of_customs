<script lang="ts">
	import { UserMinus, UserPlus, Users } from '@lucide/svelte';
	import { discordAvatarUrl, discordDefaultAvatarUrl, profileIconUrl } from '#lib/assets.js';
	import { authState } from '#lib/auth.svelte.js';
	import { championState } from '#lib/champions.svelte.js';
	import { preferencesState } from '#lib/preferences.svelte.js';
	import { compareSquads, type MatchSquad } from '#lib/sessions.js';

	let {
		squad,
		matchCountLabel,
		compareTo = null,
	}: {
		squad: MatchSquad;
		matchCountLabel: string;
		compareTo?: MatchSquad | null;
	} = $props();

	let open = $state(false);

	const diff = $derived(compareTo ? compareSquads(squad, compareTo) : null);
	const hasChanges = $derived(Boolean(diff && (diff.added.length > 0 || diff.removed.length > 0)));

	function playerInfo(player: { key: string; name: string; avatar: number | null }) {
		const member = authState.members.find(
			(m) => m.puuid === player.key || m.id === player.key || m.nick === player.name,
		);
		const icon = profileIconUrl(championState.version, player.avatar);
		const discord =
			member?.id && member.discordAvatar
				? discordAvatarUrl(member.id, member.discordAvatar)
				: member?.avatarUrl && !member.avatarUrl.includes('/embed/avatars/')
					? member.avatarUrl
					: discordDefaultAvatarUrl(member?.id);

		const mode = preferencesState.playerDisplayMode;
		const src =
			mode === 'league'
				? (icon ?? discord)
				: mode === 'discord'
					? discord
					: member?.id
						? discord
						: (icon ?? discord);

		const nick =
			mode === 'discord'
				? (member?.nick || player.name)
				: mode === 'league'
					? player.name
					: member?.nick && member.nick !== player.name
						? `${member.nick} (${player.name})`
						: player.name;

		return { src, nick };
	}
</script>

<div
	class="relative inline-flex"
	role="group"
	onpointerenter={() => (open = true)}
	onpointerleave={() => (open = false)}
	onfocusin={() => (open = true)}
	onfocusout={() => (open = false)}
>
	<button
		type="button"
		class="inline-flex cursor-help items-center gap-2 rounded-md px-1.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
		aria-describedby={open ? `squad-popover-${squad.name}` : undefined}
	>
		<Users class="size-3.5" aria-hidden="true" />
		<span class="text-foreground">{squad.name}</span>
		<span>·</span>
		<span>{matchCountLabel}</span>
		<div class="ml-1 flex -space-x-1.5">
			{#each squad.players as player (player.key)}
				{@const info = playerInfo(player)}
				<img
					src={info.src}
					alt={info.nick}
					title={info.nick}
					class="size-5 rounded-full border border-background object-cover"
				/>
			{/each}
		</div>
	</button>

	{#if open}
		<div
			id={`squad-popover-${squad.name}`}
			role="tooltip"
			class="absolute top-full left-0 z-40 w-120 pt-2"
		>
			<div class="rounded-lg border bg-popover p-3 text-popover-foreground shadow-md">
				<header class="mb-2.5 flex items-center justify-between gap-2 border-b pb-2">
					<span class="text-sm font-semibold leading-none">{squad.name}</span>
					<span class="rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
						{squad.players.length} graczy
					</span>
				</header>

				<ul class="grid grid-cols-2 gap-1.5">
					{#each squad.players as player (player.key)}
						{@const info = playerInfo(player)}
						<li class="flex min-w-0 items-center gap-1.5 text-xs">
							<img
								src={info.src}
								alt=""
								class="size-5 shrink-0 rounded-full border object-cover"
							/>
							<span class="truncate">{info.nick}</span>
						</li>
					{/each}
				</ul>

				{#if compareTo && diff}
					<div class="mt-3 space-y-2 border-t pt-2.5">
						<p class="text-[11px] font-semibold text-muted-foreground">
							Zmiany względem {compareTo.name}
						</p>

						{#if hasChanges}
							<div class="space-y-1 text-xs">
								{#each diff.added as player (player.key)}
									<p class="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
										<UserPlus class="size-3.5 shrink-0" aria-hidden="true" />
										<span class="truncate">{player.name}</span>
									</p>
								{/each}
								{#each diff.removed as player (player.key)}
									<p class="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
										<UserMinus class="size-3.5 shrink-0" aria-hidden="true" />
										<span class="truncate">{player.name}</span>
									</p>
								{/each}
							</div>
						{:else}
							<p class="text-xs text-muted-foreground">
								Ten sam skład co w {compareTo.name}.
							</p>
						{/if}
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>
