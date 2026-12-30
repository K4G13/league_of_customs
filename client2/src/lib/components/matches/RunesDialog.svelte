<script lang="ts">
	import { X } from '@lucide/svelte';
	import { championIconUrl, runeIconUrl } from '#lib/assets.js';
	import { getChampionName, getRuneInfo, getRuneName } from '#lib/champions.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { MatchPlayerBrief } from '#lib/types.js';

	let {
		player,
		onClose,
	}: {
		player: MatchPlayerBrief;
		onClose: () => void;
	} = $props();

	const SHARD_LABELS: Record<number, string> = {
		5001: 'Zdrowie (skalowanie)',
		5002: 'Pancerz',
		5003: 'Odporność na magię',
		5005: 'Prędkość ataku +10%',
		5007: 'Przyspieszenie umiejętności +8',
		5008: 'Siła adaptacyjna +9',
		5010: 'Prędkość ruchu +2%',
		5011: 'Zdrowie +65',
		5013: 'Nieustępliwość i odporność na spowolnienia',
	};

	const trees = $derived(
		[
			{ label: 'Główna ścieżka', set: player.runes?.primary, isPrimary: true },
			{ label: 'Drugorzędna ścieżka', set: player.runes?.secondary, isPrimary: false },
		].filter((entry) => Boolean(entry.set?.style || entry.set?.selections?.length)),
	);

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.stopPropagation();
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
	class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
	onclick={handleBackdropClick}
>
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="runes-dialog-title"
		class="w-full max-w-md overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg"
	>
		<div class="flex items-center justify-between gap-3 border-b px-4 py-3">
			<div class="flex min-w-0 items-center gap-2.5">
				<img
					src={championIconUrl(player.champ)}
					alt={getChampionName(player.champ)}
					class="size-8 shrink-0 rounded-md border object-cover"
				/>
				<div class="min-w-0">
					<h3 id="runes-dialog-title" class="truncate text-sm font-semibold leading-tight">
						{player.name}
					</h3>
					<p class="text-xs text-muted-foreground">Runy · {getChampionName(player.champ)}</p>
				</div>
			</div>

			<Button size="icon-sm" aria-label="Zamknij runy" onclick={onClose}>
				<X aria-hidden="true" />
			</Button>
		</div>

		<div class="space-y-4 p-4">
			{#each trees as tree (tree.label)}
				<section class="rounded-lg border bg-card p-3">
					<header class="mb-2.5 flex items-center gap-2 border-b pb-2">
						{#if runeIconUrl(getRuneInfo(tree.set?.style)?.icon)}
							<img
								src={runeIconUrl(getRuneInfo(tree.set?.style)?.icon)}
								alt=""
								class="size-5 shrink-0 object-contain"
							/>
						{/if}
						<div class="min-w-0">
							<p class="text-sm font-semibold leading-tight">
								{tree.set?.style ? getRuneName(tree.set.style) : tree.label}
							</p>
							<p class="text-[11px] text-muted-foreground">{tree.label}</p>
						</div>
					</header>

					<ul class="space-y-2">
						{#each tree.set?.selections ?? [] as runeId, index (runeId)}
							<li class="flex items-center gap-2.5 text-sm">
								{#if runeIconUrl(getRuneInfo(runeId)?.icon)}
									<img
										src={runeIconUrl(getRuneInfo(runeId)?.icon)}
										alt=""
										class={tree.isPrimary && index === 0
											? 'size-8 shrink-0 object-contain'
											: 'size-6 shrink-0 object-contain'}
									/>
								{:else}
									<span
										class="size-6 shrink-0 rounded-full border bg-muted"
										aria-hidden="true"
									></span>
								{/if}
								<span class={tree.isPrimary && index === 0 ? 'font-semibold' : ''}>
									{getRuneName(runeId)}
								</span>
							</li>
						{/each}
					</ul>
				</section>
			{/each}

			{#if player.runes?.shards?.length}
				<section class="rounded-lg border bg-card p-3">
					<p class="mb-2 text-xs font-semibold text-muted-foreground">Odłamki statystyk</p>
					<ul class="space-y-1 text-xs">
						{#each player.runes.shards as shardId, index (`${shardId}-${index}`)}
							<li class="text-foreground">
								{SHARD_LABELS[shardId] ?? `Odłamek ${shardId}`}
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</div>
	</div>
</div>
