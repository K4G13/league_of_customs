<script lang="ts">
	import { Ban, Eye, EyeOff, TrendingUp, Trophy, Users, X } from '@lucide/svelte';
	import {
		ROLE_LABELS,
		championIconUrl,
		itemIconUrl,
		objectiveIconUrl,
		profileIconUrl,
		roleIconUrl,
		runeIconUrl,
	} from '#lib/assets.js';
	import { championState, getChampionName, getRuneInfo } from '#lib/champions.svelte.js';
	import MatchTimeline from '#lib/components/matches/MatchTimeline.svelte';
	import RunesDialog from '#lib/components/matches/RunesDialog.svelte';
	import SortableHeader from '#lib/components/shared/SortableHeader.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { nextSort, sortRows, type SortState } from '#lib/sorting.js';
	import type { MatchPlayerBrief, MatchSummary } from '#lib/types.js';

	type PlayerSortField = 'name' | 'kda' | 'dmg' | 'taken' | 'gold' | 'cs' | 'vision';
	type DialogTab = 'summary' | 'timeline';

	let {
		match,
		onClose,
		canManage = false,
		toggling = false,
		onToggleExclude = undefined,
	}: {
		match: MatchSummary;
		onClose: () => void;
		canManage?: boolean;
		toggling?: boolean;
		onToggleExclude?: ((match: MatchSummary) => void) | undefined;
	} = $props();

	let activeTab = $state<DialogTab>('summary');
	let sort = $state<SortState<PlayerSortField>>({
		field: null,
		direction: 'desc',
	});
	let selectedRunePlayer = $state<MatchPlayerBrief | null>(null);

	function hasRunes(player: MatchPlayerBrief): boolean {
		return Boolean(
			player.runes?.primary?.style || player.runes?.primary?.selections?.length,
		);
	}

	function handleSort(field: PlayerSortField) {
		sort = nextSort(sort, field, field === 'name' ? 'asc' : 'desc');
	}

	function kdaValue(player: MatchPlayerBrief): number {
		return ((player.k ?? 0) + (player.a ?? 0)) / Math.max(player.d ?? 0, 1);
	}

	const ROLE_ORDER: Record<string, number> = {
		TOP: 0,
		JUNGLE: 1,
		MID: 2,
		BOT: 3,
		SUPPORT: 4,
	};

	function sortedTeam(teamId: number): MatchPlayerBrief[] {
		const players = (match.players ?? []).filter((player) => player.team === teamId);
		if (!sort.field) {
			return [...players].sort(
				(a, b) => (ROLE_ORDER[a.role ?? ''] ?? 99) - (ROLE_ORDER[b.role ?? ''] ?? 99),
			);
		}
		return sortRows(players, sort, (player, field) => {
			if (field === 'name') return player.name;
			if (field === 'kda') return kdaValue(player);
			return player[field] ?? 0;
		});
	}

	const teams = $derived(
		[
			{ id: 100, label: 'Drużyna niebieska', players: sortedTeam(100) },
			{ id: 200, label: 'Drużyna czerwona', players: sortedTeam(200) },
		].map((team) => ({
			...team,
			won: team.players.some((player) => player.win),
			kills: team.players.reduce((sum, player) => sum + (player.k ?? 0), 0),
			deaths: team.players.reduce((sum, player) => sum + (player.d ?? 0), 0),
			assists: team.players.reduce((sum, player) => sum + (player.a ?? 0), 0),
			gold: team.players.reduce((sum, player) => sum + (player.gold ?? 0), 0),
		})),
	);

	const teamObjectives = $derived(
		[...teams].map((team) => ({
			...team,
			info: (match.teams ?? []).find((entry) => entry.team === team.id) ?? null,
		})),
	);

	const hasObjectives = $derived(Boolean(match.teams?.length));

	const maxDamage = $derived(
		Math.max(1, ...(match.players ?? []).map((player) => player.dmg ?? 0)),
	);
	const maxTaken = $derived(
		Math.max(1, ...(match.players ?? []).map((player) => player.taken ?? 0)),
	);
	const durationMinutes = $derived((match.duration ?? 0) / 60);

	const formattedDateTime = $derived(
		match.date
			? new Date(match.date).toLocaleString('pl-PL', {
					day: '2-digit',
					month: '2-digit',
					year: 'numeric',
					hour: '2-digit',
					minute: '2-digit',
				})
			: '—',
	);

	const formattedDuration = $derived(
		match.duration != null
			? `${Math.floor(match.duration / 60)}:${String(match.duration % 60).padStart(2, '0')}`
			: '—',
	);

	function formatNumber(value?: number): string {
		return (value ?? 0).toLocaleString('pl-PL');
	}

	function formatKdaRatio(player: MatchPlayerBrief): string {
		const kills = player.k ?? 0;
		const deaths = player.d ?? 0;
		const assists = player.a ?? 0;
		if (deaths === 0) return 'Perfect';
		return ((kills + assists) / deaths).toFixed(2);
	}

	function formatCsPerMin(cs?: number): string {
		if (!durationMinutes) return '0.0';
		return ((cs ?? 0) / durationMinutes).toFixed(1);
	}

	function barWidth(value: number | undefined, max: number): number {
		return Math.round(((value ?? 0) / max) * 100);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && !selectedRunePlayer) {
			onClose();
		}
	}

	function handleBackdropClick(event: MouseEvent) {
		if (event.target === event.currentTarget) {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div
	role="presentation"
	class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-4"
	onclick={handleBackdropClick}
>
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="match-dialog-title"
		class="max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-xl border bg-popover text-popover-foreground shadow-lg"
	>
		<div class="sticky top-0 z-10 border-b bg-popover">
			<div class="flex items-center justify-between gap-4 px-4 py-3">
				<div>
					<h2 id="match-dialog-title" class="text-base font-semibold leading-tight">
						Szczegóły meczu
					</h2>
					<p class="text-xs text-muted-foreground tabular-nums">
						{formattedDateTime} · {formattedDuration} · ID {match.id}
					</p>
				</div>

				<div class="flex items-center gap-2">
					{#if canManage && onToggleExclude}
						<Button
							size="icon-sm"
							disabled={toggling}
							aria-label={match.excluded ? `Przywróć mecz ${match.id}` : `Wyklucz mecz ${match.id}`}
							title={match.excluded
								? 'Przywróć mecz do historii i statystyk'
								: 'Wyklucz mecz (zostaje w bazie, ale nie jest liczony)'}
							onclick={() => onToggleExclude(match)}
						>
							{#if match.excluded}
								<Eye aria-hidden="true" />
							{:else}
								<EyeOff aria-hidden="true" />
							{/if}
						</Button>
					{/if}
					<Button size="icon-sm" aria-label="Zamknij szczegóły meczu" onclick={onClose}>
						<X aria-hidden="true" />
					</Button>
				</div>
			</div>

			<div class="flex items-center gap-1.5 px-4 pb-3" role="tablist" aria-label="Sekcje szczegółów meczu">
				<Button
					size="sm"
					role="tab"
					variant={activeTab === 'summary' ? 'secondary' : 'outline'}
					class={activeTab === 'summary' ? 'border border-foreground/30' : undefined}
					aria-selected={activeTab === 'summary'}
					onclick={() => (activeTab = 'summary')}
				>
					<Users aria-hidden="true" />
					Drużyny i bany
				</Button>
				<Button
					size="sm"
					role="tab"
					variant={activeTab === 'timeline' ? 'secondary' : 'outline'}
					class={activeTab === 'timeline' ? 'border border-foreground/30' : undefined}
					aria-selected={activeTab === 'timeline'}
					onclick={() => (activeTab = 'timeline')}
				>
					<TrendingUp aria-hidden="true" />
					Przebieg gry
				</Button>
			</div>
		</div>

		<div class="space-y-4 p-4">
			{#if activeTab === 'summary'}
			{#each teams as team (team.id)}
				<section
					class={`overflow-hidden rounded-lg border ${
						team.won ? 'border-emerald-500/40' : 'border-border'
					}`}
				>
					<header
						class={`flex flex-wrap items-center justify-between gap-4 border-b px-4 py-2 text-xs font-semibold ${
							team.won
								? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
								: 'bg-muted/50 text-muted-foreground'
						}`}
					>
						<div class="flex items-center gap-2">
							<span>{team.label}</span>
							{#if team.won}
								<span class="inline-flex items-center gap-1">
									<Trophy class="size-3.5" aria-hidden="true" />
									Wygrana
								</span>
							{:else}
								<span>Przegrana</span>
							{/if}
						</div>
						<div class="flex items-center gap-4 tabular-nums">
							<span>{team.kills} / {team.deaths} / {team.assists}</span>
							<span>{formatNumber(team.gold)} zł</span>
						</div>
					</header>

					<div class="overflow-x-auto">
						<table class="w-full min-w-[920px] table-fixed border-collapse text-sm">
							<colgroup>
								<col class="w-[24%]" />
								<col class="w-[10%]" />
								<col class="w-[12%]" />
								<col class="w-[12%]" />
								<col class="w-[8%]" />
								<col class="w-[7%]" />
								<col class="w-[8%]" />
								<col class="w-[19%]" />
							</colgroup>
							<thead>
								<tr class="border-b bg-muted/25 text-xs font-medium text-muted-foreground">
									<th class="px-3 py-2 text-left">
										<SortableHeader
											field="name"
											label="Gracz"
											sortField={sort.field}
											sortDirection={sort.direction}
											onSort={handleSort}
										/>
									</th>
									<th class="px-3 py-2 text-center">
										<SortableHeader
											field="kda"
											label="K/D/A"
											align="center"
											sortField={sort.field}
											sortDirection={sort.direction}
											onSort={handleSort}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="dmg"
											label="Obrażenia"
											align="right"
											sortField={sort.field}
											sortDirection={sort.direction}
											onSort={handleSort}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="taken"
											label="Otrzymane"
											align="right"
											sortField={sort.field}
											sortDirection={sort.direction}
											onSort={handleSort}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="gold"
											label="Złoto"
											align="right"
											sortField={sort.field}
											sortDirection={sort.direction}
											onSort={handleSort}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="cs"
											label="CS"
											align="right"
											sortField={sort.field}
											sortDirection={sort.direction}
											onSort={handleSort}
										/>
									</th>
									<th class="px-3 py-2 text-right">
										<SortableHeader
											field="vision"
											label="Wizja"
											align="right"
											sortField={sort.field}
											sortDirection={sort.direction}
											onSort={handleSort}
										/>
									</th>
									<th class="px-3 py-2 text-right">Build</th>
								</tr>
							</thead>
							<tbody class="divide-y">
								{#each team.players as player (player.pid)}
									<tr class="transition-colors hover:bg-muted/30">
										<td class="px-3 py-2.5">
											<div class="flex items-center gap-2">
												<img
													src={championIconUrl(player.champ)}
													alt={getChampionName(player.champ)}
													title={getChampionName(player.champ)}
													class="size-8 shrink-0 rounded-md border object-cover"
												/>

												{#if profileIconUrl(championState.version, player.avatar)}
													<img
														src={profileIconUrl(championState.version, player.avatar)}
														alt=""
														class="size-7 shrink-0 rounded-full border object-cover"
													/>
												{:else}
													<span
														class="flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted text-xs font-semibold"
														aria-hidden="true"
													>
														{player.name.charAt(0).toUpperCase()}
													</span>
												{/if}

												<div class="min-w-0 flex-1">
													<p class="truncate font-medium leading-tight">{player.name}</p>
													<div class="flex items-center gap-2 text-xs text-muted-foreground">
														<span class="inline-flex items-center gap-1">
															{#if roleIconUrl(player.role)}
																<img
																	src={roleIconUrl(player.role)}
																	alt=""
																	class="size-3.5 opacity-80 dark:invert"
																/>
															{/if}
															<span>{player.role ? (ROLE_LABELS[player.role] ?? player.role) : 'Nieznana'}</span>
														</span>

														{#if hasRunes(player)}
															<button
																type="button"
																onclick={() => (selectedRunePlayer = player)}
																title={`Pokaż wszystkie runy gracza ${player.name}`}
																aria-label={`Pokaż wszystkie runy gracza ${player.name}`}
																class="inline-flex cursor-pointer items-center gap-0.5 rounded border bg-background px-1 py-0.5 transition-colors hover:bg-accent"
															>
																{#if runeIconUrl(getRuneInfo(player.runes?.primary.selections?.[0] ?? player.runes?.primary.style)?.icon)}
																	<img
																		src={runeIconUrl(getRuneInfo(player.runes?.primary.selections?.[0] ?? player.runes?.primary.style)?.icon)}
																		alt=""
																		class="size-4 object-contain"
																	/>
																{/if}
																{#if runeIconUrl(getRuneInfo(player.runes?.secondary.style)?.icon)}
																	<img
																		src={runeIconUrl(getRuneInfo(player.runes?.secondary.style)?.icon)}
																		alt=""
																		class="size-3.5 object-contain opacity-85"
																	/>
																{/if}
															</button>
														{/if}
													</div>
												</div>
											</div>
										</td>

										<td class="px-3 py-2.5 text-center tabular-nums">
											<p class="text-xs font-medium leading-tight">
												{player.k ?? 0}/{player.d ?? 0}/{player.a ?? 0}
											</p>
											<p class="text-[11px] text-muted-foreground">{formatKdaRatio(player)}</p>
										</td>

										<td class="px-3 py-2.5 tabular-nums">
											<div class="space-y-1">
												<p class="text-right text-xs font-medium">{formatNumber(player.dmg)}</p>
												<div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
													<div
														class="h-full rounded-full bg-rose-500/80"
														style={`width: ${barWidth(player.dmg, maxDamage)}%`}
													></div>
												</div>
											</div>
										</td>

										<td class="px-3 py-2.5 tabular-nums">
											<div class="space-y-1">
												<p class="text-right text-xs font-medium">{formatNumber(player.taken)}</p>
												<div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
													<div
														class="h-full rounded-full bg-muted-foreground/60"
														style={`width: ${barWidth(player.taken, maxTaken)}%`}
													></div>
												</div>
											</div>
										</td>

										<td class="px-3 py-2.5 text-right text-xs font-medium tabular-nums">
											{formatNumber(player.gold)}
										</td>

										<td class="px-3 py-2.5 text-right tabular-nums">
											<p class="text-xs font-medium leading-tight">{player.cs ?? 0}</p>
											<p class="text-[11px] text-muted-foreground">{formatCsPerMin(player.cs)}/m</p>
										</td>

										<td
											class="px-3 py-2.5 text-right tabular-nums"
											title={`Wardy: ${player.wards ?? 0} · Control: ${player.pinks ?? 0} · Zniszczone: ${player.cleared ?? 0}`}
										>
											<p class="text-xs font-medium leading-tight">{player.vision ?? 0}</p>
											<p class="text-[11px] text-muted-foreground">
												{player.wards ?? 0}/{player.pinks ?? 0}/{player.cleared ?? 0}
											</p>
										</td>

										<td class="px-3 py-2.5">
											<div class="flex items-center justify-end gap-1" aria-label={`Przedmioty gracza ${player.name}`}>
												{#each Array.from({ length: 7 }, (_, index) => player.items?.[index] ?? 0) as itemId, index (index)}
													{#if itemIconUrl(championState.version, itemId)}
														<img
															src={itemIconUrl(championState.version, itemId)}
															alt=""
															title={`Przedmiot ${itemId}`}
															loading="lazy"
															class="size-6 rounded-sm border object-cover"
														/>
													{:else}
														<span
															class="size-6 rounded-sm border border-dashed bg-muted/40"
															aria-hidden="true"
														></span>
													{/if}
												{/each}
											</div>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			{/each}

			{#if hasObjectives}
				<section class="overflow-hidden rounded-lg border">
					<header class="flex items-center justify-between gap-2 border-b bg-muted/50 px-4 py-2 text-xs font-semibold text-muted-foreground">
						<span>Struktury, objective'y i bany</span>
					</header>

					<div class="overflow-x-auto">
						<table class="w-full min-w-[720px] table-fixed border-collapse text-sm">
							<colgroup>
								<col class="w-[22%]" />
								<col class="w-[9%]" />
								<col class="w-[9%]" />
								<col class="w-[9%]" />
								<col class="w-[9%]" />
								<col class="w-[9%]" />
								<col class="w-[9%]" />
								<col class="w-[24%]" />
							</colgroup>
							<thead>
								<tr class="border-b bg-muted/25 text-xs font-medium text-muted-foreground">
									<th class="px-3 py-2 text-left">Drużyna</th>
									<th class="px-2 py-2 text-center" title="Zniszczone wieże">Wieże</th>
									<th class="px-2 py-2 text-center" title="Zniszczone inhibitory">Inhib.</th>
									<th class="px-2 py-2 text-center" title="Zabite smoki">Smoki</th>
									<th class="px-2 py-2 text-center" title="Zabite Barony">Barony</th>
									<th class="px-2 py-2 text-center" title="Zabite Heraldy">Heraldy</th>
									<th class="px-2 py-2 text-center" title="Zabite larwy Pustki">Larwy</th>
									<th class="px-3 py-2 text-right">
										<span class="inline-flex items-center gap-1">
											<Ban class="size-3.5" aria-hidden="true" />
											<span>Bany</span>
										</span>
									</th>
								</tr>
							</thead>
							<tbody class="divide-y">
								{#each teamObjectives as team (team.id)}
									<tr class="transition-colors hover:bg-muted/30">
										<td class="px-3 py-2.5">
											<span class="inline-flex items-center gap-2 font-medium">
												<span>{team.label}</span>
												{#if team.won}
													<Trophy
														class="size-3.5 text-emerald-600 dark:text-emerald-400"
														aria-hidden="true"
													/>
												{/if}
											</span>
										</td>
										<td class="px-2 py-2.5 text-center font-medium tabular-nums">
											<span class="inline-flex items-center justify-center gap-1">
												<img
													src={objectiveIconUrl('tower', team.id === 200 ? 200 : 100)}
													alt="Wieże"
													class="size-4 shrink-0 object-contain"
												/>
												<span>{team.info?.tower ?? '—'}</span>
											</span>
										</td>
										<td class="px-2 py-2.5 text-center font-medium tabular-nums">
											<span class="inline-flex items-center justify-center gap-1">
												<img
													src={objectiveIconUrl('inhibitor', team.id === 200 ? 200 : 100)}
													alt="Inhibitory"
													class="size-4 shrink-0 object-contain"
												/>
												<span>{team.info?.inhib ?? '—'}</span>
											</span>
										</td>
										<td class="px-2 py-2.5 text-center font-medium tabular-nums">
											<span class="inline-flex items-center justify-center gap-1">
												<img
													src={objectiveIconUrl('dragon', team.id === 200 ? 200 : 100)}
													alt="Smoki"
													class="size-4 shrink-0 object-contain"
												/>
												<span>{team.info?.dragon ?? '—'}</span>
											</span>
										</td>
										<td class="px-2 py-2.5 text-center font-medium tabular-nums">
											<span class="inline-flex items-center justify-center gap-1">
												<img
													src={objectiveIconUrl('baron', team.id === 200 ? 200 : 100)}
													alt="Barony"
													class="size-4 shrink-0 object-contain"
												/>
												<span>{team.info?.baron ?? '—'}</span>
											</span>
										</td>
										<td class="px-2 py-2.5 text-center font-medium tabular-nums">
											<span class="inline-flex items-center justify-center gap-1">
												<img
													src={objectiveIconUrl('herald', team.id === 200 ? 200 : 100)}
													alt="Heraldy"
													class="size-4 shrink-0 object-contain"
												/>
												<span>{team.info?.herald ?? '—'}</span>
											</span>
										</td>
										<td class="px-2 py-2.5 text-center font-medium tabular-nums">
											<span class="inline-flex items-center justify-center gap-1">
												<img
													src={objectiveIconUrl('grubs')}
													alt="Larwy Pustki"
													class="size-4 shrink-0 object-contain opacity-90"
												/>
												<span>{team.info?.grubs ?? '—'}</span>
											</span>
										</td>
										<td class="px-3 py-2.5">
											<div class="flex items-center justify-end gap-1">
												{#each team.info?.bans ?? [] as champId, index (`${champId}-${index}`)}
													<img
														src={championIconUrl(champId)}
														alt={getChampionName(champId)}
														title={getChampionName(champId)}
														loading="lazy"
														class="size-6 rounded-sm border object-cover opacity-85 grayscale-[30%]"
													/>
												{:else}
													<span class="text-xs text-muted-foreground">Brak</span>
												{/each}
											</div>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			{/if}
			{:else}
				<MatchTimeline {match} />
			{/if}
		</div>
	</div>
</div>

{#if selectedRunePlayer}
	<RunesDialog player={selectedRunePlayer} onClose={() => (selectedRunePlayer = null)} />
{/if}
