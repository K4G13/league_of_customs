<script lang="ts">
	import { onDestroy } from 'svelte';
	import { TrendingUp } from '@lucide/svelte';
	import {
		championIconUrl,
		killIconUrl,
		objectiveIconUrl,
		type ObjectiveIconType,
	} from '#lib/assets.js';
	import { getChampionName } from '#lib/champions.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { MatchEvent, MatchPlayerBrief, MatchSummary } from '#lib/types.js';

	type ChartMode = 'diff' | 'total';

	interface DecoratedEvent {
		key: string;
		event: MatchEvent;
		team: 100 | 200 | null;
		cx: number;
		cy: number;
		markerClass: string;
		killer: MatchPlayerBrief | null;
		victim: MatchPlayerBrief | null;
		assists: MatchPlayerBrief[];
		ariaLabel: string;
	}

	interface EventCluster {
		key: string;
		items: DecoratedEvent[];
		centerX: number;
		minX: number;
		maxX: number;
		minTime: number;
		maxTime: number;
		team: 100 | 200 | null;
	}

	let { match }: { match: MatchSummary } = $props();

	let chartMode = $state<ChartMode>('diff');
	let hoveredIndex = $state<number | null>(null);
	let activeEvent = $state<DecoratedEvent | null>(null);
	let activeCluster = $state<EventCluster | null>(null);
	let tooltipPos = $state({ x: 50, y: 0 });
	let zoomExpanded = $state(false);
	let closeTimer: ReturnType<typeof setTimeout> | null = null;
	let expandRaf1: number | null = null;
	let expandRaf2: number | null = null;

	const PAD_LEFT = 54;
	const PAD_RIGHT = 20;
	const PAD_TOP = 20;
	const CHART_HEIGHT = 175;
	const SVG_WIDTH = 960;
	const SVG_HEIGHT = 318;
	const PLOT_WIDTH = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
	const ZERO_Y = PAD_TOP + CHART_HEIGHT / 2;
	const TIMELINE_Y = 278;
	const CLUSTER_GAP_PX = 18;

	const frames = $derived(match.frames ?? []);
	const players = $derived(match.players ?? []);

	const allTimelineEvents = $derived(
		(match.events ?? [])
			.filter((event) =>
				['CHAMPION_KILL', 'BUILDING_KILL', 'ELITE_MONSTER_KILL'].includes(event.type),
			)
			.sort((a, b) => a.timestamp - b.timestamp),
	);

	const matchEnd = $derived(
		Math.max(1000, (match.duration ?? 0) * 1000, frames.at(-1)?.t ?? 0),
	);

	const frameStats = $derived(
		frames.map((frame) => {
			let blueGold = 0;
			let redGold = 0;
			for (const player of players) {
				const gold = frame.g?.[player.pid] ?? 0;
				if (player.team === 100) blueGold += gold;
				else redGold += gold;
			}
			return {
				t: frame.t,
				blueGold,
				redGold,
				diff: blueGold - redGold,
			};
		}),
	);

	const maxAbsDiff = $derived(
		Math.max(1000, ...frameStats.map((item) => Math.abs(item.diff))),
	);
	const maxTeamGold = $derived(
		Math.max(5000, ...frameStats.map((item) => Math.max(item.blueGold, item.redGold))),
	);

	const niceDiffLimit = $derived(Math.ceil(maxAbsDiff / 1000) * 1000);
	const niceTotalLimit = $derived(Math.ceil(maxTeamGold / 5000) * 5000);

	function xForTime(ms: number): number {
		return PAD_LEFT + Math.min(1, Math.max(0, ms / matchEnd)) * PLOT_WIDTH;
	}

	function yForDiff(diff: number): number {
		return ZERO_Y - (diff / niceDiffLimit) * (CHART_HEIGHT / 2);
	}

	function yForTotal(gold: number): number {
		return PAD_TOP + CHART_HEIGHT - (gold / niceTotalLimit) * CHART_HEIGHT;
	}

	const diffLinePoints = $derived(
		frameStats
			.map((item) => `${xForTime(item.t).toFixed(1)},${yForDiff(item.diff).toFixed(1)}`)
			.join(' '),
	);

	const diffAreaPath = $derived.by(() => {
		if (frameStats.length === 0) return '';
		const firstX = xForTime(frameStats[0].t).toFixed(1);
		const lastX = xForTime(frameStats.at(-1)!.t).toFixed(1);
		const coords = frameStats
			.map((item) => `${xForTime(item.t).toFixed(1)},${yForDiff(item.diff).toFixed(1)}`)
			.join(' L ');
		return `M ${firstX},${ZERO_Y} L ${coords} L ${lastX},${ZERO_Y} Z`;
	});

	const blueLinePoints = $derived(
		frameStats
			.map((item) => `${xForTime(item.t).toFixed(1)},${yForTotal(item.blueGold).toFixed(1)}`)
			.join(' '),
	);
	const redLinePoints = $derived(
		frameStats
			.map((item) => `${xForTime(item.t).toFixed(1)},${yForTotal(item.redGold).toFixed(1)}`)
			.join(' '),
	);

	const timeTicks = $derived(
		Array.from(
			{ length: Math.floor(matchEnd / 300_000) + 1 },
			(_, index) => index * 300_000,
		),
	);

	const hoveredPoint = $derived(
		hoveredIndex !== null && frameStats[hoveredIndex] ? frameStats[hoveredIndex] : null,
	);

	function interpolateFrame(ms: number) {
		if (frameStats.length === 0) return null;
		if (ms <= frameStats[0].t) return frameStats[0];
		const last = frameStats.at(-1)!;
		if (ms >= last.t) return last;
		for (let i = 0; i < frameStats.length - 1; i += 1) {
			const a = frameStats[i];
			const b = frameStats[i + 1];
			if (ms >= a.t && ms <= b.t) {
				const ratio = b.t === a.t ? 0 : (ms - a.t) / (b.t - a.t);
				const blueGold = Math.round(a.blueGold + (b.blueGold - a.blueGold) * ratio);
				const redGold = Math.round(a.redGold + (b.redGold - a.redGold) * ratio);
				return {
					t: ms,
					blueGold,
					redGold,
					diff: blueGold - redGold,
				};
			}
		}
		return null;
	}

	const focusPoint = $derived(
		activeEvent ? interpolateFrame(activeEvent.event.timestamp) : hoveredPoint,
	);

	const focusLineClass = $derived(
		activeEvent?.team === 100
			? 'stroke-sky-500/75'
			: activeEvent?.team === 200
				? 'stroke-rose-500/75'
				: 'stroke-foreground/45',
	);

	const clipId = $props.id();

	const MONSTER_LABELS: Record<string, string> = {
		DRAGON: 'Smok',
		BARON_NASHOR: 'Baron',
		RIFTHERALD: 'Herald',
		HORDE: 'Larwy Pustki',
	};

	const LANE_SHORT: Record<string, string> = {
		TOP_LANE: 'TOP',
		MID_LANE: 'MID',
		BOT_LANE: 'BOT',
	};

	function formatClock(ms: number): string {
		const totalSeconds = Math.max(0, Math.floor(ms / 1000));
		return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
	}

	function formatGoldShort(value: number): string {
		const abs = Math.abs(value);
		if (abs >= 1000) {
			return `${value < 0 ? '-' : ''}${(abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}k`;
		}
		return `${Math.round(value)}`;
	}

	function findPlayer(pid?: number): MatchPlayerBrief | null {
		if (!pid) return null;
		return players.find((player) => player.pid === pid) ?? null;
	}

	function eventTeam(event: MatchEvent): 100 | 200 | null {
		if (event.type === 'CHAMPION_KILL' || event.type === 'ELITE_MONSTER_KILL') {
			const team = findPlayer(event.killerId)?.team;
			return team === 100 || team === 200 ? team : null;
		}
		if (event.type === 'BUILDING_KILL') {
			return event.teamId === 100 ? 200 : event.teamId === 200 ? 100 : null;
		}
		return null;
	}

	function eventAriaLabel(
		event: MatchEvent,
		killer: MatchPlayerBrief | null,
		victim: MatchPlayerBrief | null,
	): string {
		const time = formatClock(event.timestamp);
		if (event.type === 'CHAMPION_KILL') {
			return `${time} ${killer ? getChampionName(killer.champ) : 'Wieża/Miniony'} -> ${victim ? getChampionName(victim.champ) : '?'}`;
		}
		if (event.type === 'BUILDING_KILL') {
			const structure = event.buildingType === 'INHIBITOR_BUILDING' ? 'Inhibitor' : 'Wieża';
			return `${time} ${killer ? getChampionName(killer.champ) : 'Drużyna'} -> ${structure}`;
		}
		return `${time} ${killer ? getChampionName(killer.champ) : 'Drużyna'} -> ${MONSTER_LABELS[event.monsterType ?? ''] ?? 'Objective'}`;
	}

	const decoratedEvents = $derived<DecoratedEvent[]>(
		allTimelineEvents.map((event, index) => {
			const team = eventTeam(event);
			const cx = xForTime(event.timestamp);
			const cy = team === 100 ? TIMELINE_Y - 12 : TIMELINE_Y + 12;
			const killer = findPlayer(event.killerId);
			const victim = findPlayer(event.victimId);
			const assists = (event.assistingParticipantIds ?? [])
				.map((pid) => findPlayer(pid))
				.filter((p): p is MatchPlayerBrief => p !== null);
			const markerClass =
				team === 100
					? 'fill-sky-500 stroke-background'
					: team === 200
						? 'fill-rose-500 stroke-background'
						: 'fill-muted-foreground stroke-background';

			return {
				key: `${event.type}-${event.timestamp}-${index}`,
				event,
				team,
				cx,
				cy,
				markerClass,
				killer,
				victim,
				assists,
				ariaLabel: eventAriaLabel(event, killer, victim),
			};
		}),
	);

	// Grupujemy bliskie zdarzenia (niezależnie od strony) w klastry, żeby dało się je powiększyć
	const eventClusters = $derived.by<EventCluster[]>(() => {
		const clusters: EventCluster[] = [];
		for (const item of decoratedEvents) {
			const last = clusters.at(-1);
			if (last && item.cx - last.maxX <= CLUSTER_GAP_PX) {
				last.items.push(item);
				last.maxX = Math.max(last.maxX, item.cx);
				last.maxTime = Math.max(last.maxTime, item.event.timestamp);
				last.centerX = (last.minX + last.maxX) / 2;
				last.team = last.items.every((entry) => entry.team === item.team) ? item.team : null;
			} else {
				clusters.push({
					key: `cluster-${item.key}`,
					items: [item],
					centerX: item.cx,
					minX: item.cx,
					maxX: item.cx,
					minTime: item.event.timestamp,
					maxTime: item.event.timestamp,
					team: item.team,
				});
			}
		}
		return clusters;
	});

	function cancelClose() {
		if (closeTimer) {
			clearTimeout(closeTimer);
			closeTimer = null;
		}
	}

	function cancelExpand() {
		if (expandRaf1 !== null) {
			cancelAnimationFrame(expandRaf1);
			expandRaf1 = null;
		}
		if (expandRaf2 !== null) {
			cancelAnimationFrame(expandRaf2);
			expandRaf2 = null;
		}
	}

	function triggerZoomExpand() {
		cancelExpand();
		zoomExpanded = false;
		expandRaf1 = requestAnimationFrame(() => {
			expandRaf2 = requestAnimationFrame(() => {
				zoomExpanded = true;
			});
		});
	}

	function scheduleClose() {
		cancelClose();
		closeTimer = setTimeout(() => {
			activeEvent = null;
			activeCluster = null;
			zoomExpanded = false;
		}, 180);
	}

	onDestroy(() => {
		cancelClose();
		cancelExpand();
	});

	function eventsLabel(count: number): string {
		const last = count % 10;
		const lastTwo = count % 100;
		if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} zdarzenia`;
		return `${count} zdarzeń`;
	}

	function openCluster(cluster: EventCluster) {
		cancelClose();
		tooltipPos = {
			x: Math.min(92, Math.max(8, (cluster.centerX / SVG_WIDTH) * 100)),
			y: 0,
		};
		if (cluster.items.length === 1) {
			cancelExpand();
			zoomExpanded = false;
			activeCluster = null;
			activeEvent = cluster.items[0];
		} else if (activeCluster?.key !== cluster.key) {
			activeCluster = cluster;
			activeEvent = null;
			triggerZoomExpand();
		}
	}

	function openSingleEvent(item: DecoratedEvent) {
		cancelClose();
		activeEvent = item;
	}

	function handleChartPointerMove(event: PointerEvent) {
		if (frameStats.length === 0) return;
		const svg = event.currentTarget as SVGSVGElement;
		const rect = svg.getBoundingClientRect();
		const relX = ((event.clientX - rect.left) / rect.width) * SVG_WIDTH;
		const ratio = Math.min(1, Math.max(0, (relX - PAD_LEFT) / PLOT_WIDTH));
		const targetTime = ratio * matchEnd;

		let closestIdx = 0;
		let minDelta = Number.POSITIVE_INFINITY;
		for (let i = 0; i < frameStats.length; i += 1) {
			const delta = Math.abs(frameStats[i].t - targetTime);
			if (delta < minDelta) {
				minDelta = delta;
				closestIdx = i;
			}
		}
		hoveredIndex = closestIdx;
	}

	function handleChartPointerLeave() {
		hoveredIndex = null;
	}

	const clusterViews = $derived(
		eventClusters.map((cluster) => {
			const single = cluster.items.length === 1 ? cluster.items[0] : null;
			const isActive = single ? activeEvent?.key === single.key : activeCluster?.key === cluster.key;
			return {
				cluster,
				single,
				isActive,
				diamondRadius: isActive ? 8 : 6.5,
				rectSize: isActive ? 12 : 10,
				dotClass:
					cluster.team === 100
						? 'fill-sky-500 stroke-background'
						: cluster.team === 200
							? 'fill-rose-500 stroke-background'
							: 'fill-foreground stroke-background',
			};
		}),
	);

	const zoomedItems = $derived(
		activeCluster
			? activeCluster.items.map((item, index) => ({
					item,
					leftPct: zoomPositionPercent(item, activeCluster!, index),
					selected: activeEvent?.key === item.key,
				}))
			: [],
	);

	const clusterAnchorPct = $derived(
		activeCluster ? (activeCluster.centerX / SVG_WIDTH) * 100 : 50,
	);

	const zoomBoxWidthPx = $derived(
		activeCluster ? Math.min(620, Math.max(188, activeCluster.items.length * 52 + 44)) : 0,
	);

	const hasClusters = $derived(eventClusters.some((cluster) => cluster.items.length > 1));

	function eventObjectIconType(event: MatchEvent): ObjectiveIconType {
		if (event.type === 'BUILDING_KILL') {
			return event.buildingType === 'INHIBITOR_BUILDING' ? 'inhibitor' : 'tower';
		}
		if (event.monsterType === 'BARON_NASHOR') return 'baron';
		if (event.monsterType === 'DRAGON') return 'dragon';
		if (event.monsterType === 'RIFTHERALD') return 'herald';
		return 'grubs';
	}

	function teamRingClass(team: 100 | 200 | null): string {
		if (team === 100) return 'border-sky-500/60';
		if (team === 200) return 'border-rose-500/60';
		return 'border-border';
	}

	function zoomPositionPercent(item: DecoratedEvent, cluster: EventCluster, index: number): number {
		const count = cluster.items.length;
		if (count <= 1) return 50;
		const span = cluster.maxTime - cluster.minTime;
		if (span <= 0) {
			return (index / (count - 1)) * 100;
		}
		const timeRatio = (item.event.timestamp - cluster.minTime) / span;
		// Mieszamy pozycję czasową z równomiernym rozstawieniem, żeby znaczniki nigdy na siebie nie nachodziły
		const evenRatio = index / (count - 1);
		return (timeRatio * 0.45 + evenRatio * 0.55) * 100;
	}
</script>

<section class="overflow-hidden rounded-lg border">
	<header class="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/50 px-4 py-2.5">
		<div class="flex items-center gap-2 text-xs font-semibold text-foreground">
			<TrendingUp class="size-3.5 text-muted-foreground" aria-hidden="true" />
			<span>Przebieg gry i wykres złota</span>
		</div>

		{#if frameStats.length > 0}
			<div class="flex items-center gap-1.5" role="group" aria-label="Tryb wykresu złota">
				<Button
					size="sm"
					variant={chartMode === 'diff' ? 'secondary' : 'outline'}
					class="h-7 px-2.5 text-xs"
					onclick={() => (chartMode = 'diff')}
				>
					Przewaga złota
				</Button>
				<Button
					size="sm"
					variant={chartMode === 'total' ? 'secondary' : 'outline'}
					class="h-7 px-2.5 text-xs"
					onclick={() => (chartMode = 'total')}
				>
					Złoto drużyn
				</Button>
			</div>
		{/if}
	</header>

	<div class="space-y-3 p-4">
		{#if frameStats.length > 0}
			<div class="flex min-h-7 flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/25 px-3 py-1.5 text-xs tabular-nums">
				{#if focusPoint}
					<div class="flex flex-wrap items-center gap-3">
						<span class="font-semibold text-foreground">{formatClock(focusPoint.t)}</span>
						<span class="text-sky-600 dark:text-sky-400">
							Niebiescy: {Math.round(focusPoint.blueGold).toLocaleString('pl-PL')} zł
						</span>
						<span class="text-rose-600 dark:text-rose-400">
							Czerwoni: {Math.round(focusPoint.redGold).toLocaleString('pl-PL')} zł
						</span>
						<span
							class={focusPoint.diff >= 0
								? 'font-semibold text-sky-600 dark:text-sky-400'
								: 'font-semibold text-rose-600 dark:text-rose-400'}
						>
							{focusPoint.diff >= 0 ? 'Niebiescy' : 'Czerwoni'} +
							{Math.abs(Math.round(focusPoint.diff)).toLocaleString('pl-PL')} zł
						</span>
					</div>
				{:else}
					<span class="text-muted-foreground">
						Najedź na wykres lub znacznik na osi czasu.
					</span>
				{/if}

				<div class="flex items-center gap-3 text-[11px] text-muted-foreground">
					<span class="inline-flex items-center gap-1">
						<span class="size-2 rounded-full bg-sky-500"></span>
						Niebiescy
					</span>
					<span class="inline-flex items-center gap-1">
						<span class="size-2 rounded-full bg-rose-500"></span>
						Czerwoni
					</span>
				</div>
			</div>

			<div class="overflow-x-auto">
				<div class="relative min-w-[640px]">
					<svg
						viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
						class="h-auto w-full select-none"
					role="img"
					aria-label="Wykres złota i oś zdarzeń"
					onpointermove={handleChartPointerMove}
					onpointerleave={handleChartPointerLeave}
				>
					<defs>
						<clipPath id={`${clipId}-top`}>
							<rect x={PAD_LEFT} y={PAD_TOP} width={PLOT_WIDTH} height={CHART_HEIGHT / 2} />
						</clipPath>
						<clipPath id={`${clipId}-bottom`}>
							<rect x={PAD_LEFT} y={ZERO_Y} width={PLOT_WIDTH} height={CHART_HEIGHT / 2} />
						</clipPath>
					</defs>

					{#if chartMode === 'diff'}
						<line
							x1={PAD_LEFT}
							x2={SVG_WIDTH - PAD_RIGHT}
							y1={PAD_TOP}
							y2={PAD_TOP}
							class="stroke-border"
							stroke-dasharray="4 4"
						/>
						<line
							x1={PAD_LEFT}
							x2={SVG_WIDTH - PAD_RIGHT}
							y1={PAD_TOP + CHART_HEIGHT}
							y2={PAD_TOP + CHART_HEIGHT}
							class="stroke-border"
							stroke-dasharray="4 4"
						/>
						<line
							x1={PAD_LEFT}
							x2={SVG_WIDTH - PAD_RIGHT}
							y1={ZERO_Y}
							y2={ZERO_Y}
							class="stroke-foreground/45"
							stroke-width="1.2"
						/>

						<text x={PAD_LEFT - 8} y={PAD_TOP + 4} text-anchor="end" class="fill-sky-500 text-[10px]">
							+{formatGoldShort(niceDiffLimit)}
						</text>
						<text x={PAD_LEFT - 8} y={ZERO_Y + 4} text-anchor="end" class="fill-muted-foreground text-[10px]">
							0
						</text>
						<text
							x={PAD_LEFT - 8}
							y={PAD_TOP + CHART_HEIGHT + 4}
							text-anchor="end"
							class="fill-rose-500 text-[10px]"
						>
							+{formatGoldShort(niceDiffLimit)}
						</text>

						<path d={diffAreaPath} clip-path={`url(#${clipId}-top)`} class="fill-sky-500/20" />
						<path d={diffAreaPath} clip-path={`url(#${clipId}-bottom)`} class="fill-rose-500/20" />

						<polyline
							fill="none"
							stroke-width="2"
							points={diffLinePoints}
							clip-path={`url(#${clipId}-top)`}
							class="stroke-sky-500"
						/>
						<polyline
							fill="none"
							stroke-width="2"
							points={diffLinePoints}
							clip-path={`url(#${clipId}-bottom)`}
							class="stroke-rose-500"
						/>
					{:else}
						{#each [0, 0.25, 0.5, 0.75, 1] as step (step)}
							<line
								x1={PAD_LEFT}
								x2={SVG_WIDTH - PAD_RIGHT}
								y1={PAD_TOP + CHART_HEIGHT * (1 - step)}
								y2={PAD_TOP + CHART_HEIGHT * (1 - step)}
								class="stroke-border"
								stroke-dasharray={step === 0 ? undefined : '4 4'}
							/>
							<text
								x={PAD_LEFT - 8}
								y={PAD_TOP + CHART_HEIGHT * (1 - step) + 4}
								text-anchor="end"
								class="fill-muted-foreground text-[10px]"
							>
								{formatGoldShort(niceTotalLimit * step)}
							</text>
						{/each}

						<polyline fill="none" stroke-width="2" points={blueLinePoints} class="stroke-sky-500" />
						<polyline fill="none" stroke-width="2" points={redLinePoints} class="stroke-rose-500" />
					{/if}

					<!-- Kursor wykresu złota (hover na wykresie lub zdarzeniu / zoomie) -->
					{#if focusPoint}
						<line
							x1={xForTime(focusPoint.t)}
							x2={xForTime(focusPoint.t)}
							y1={PAD_TOP}
							y2={activeEvent ? TIMELINE_Y : PAD_TOP + CHART_HEIGHT}
							class={focusLineClass}
							stroke-width={activeEvent ? '1.5' : '1'}
							stroke-dasharray="4 3"
						/>
						{#if chartMode === 'diff'}
							<circle
								cx={xForTime(focusPoint.t)}
								cy={yForDiff(focusPoint.diff)}
								r="4.5"
								class={focusPoint.diff >= 0
									? 'fill-sky-500 stroke-background'
									: 'fill-rose-500 stroke-background'}
								stroke-width="2"
							/>
						{:else}
							<circle
								cx={xForTime(focusPoint.t)}
								cy={yForTotal(focusPoint.blueGold)}
								r="4.5"
								class="fill-sky-500 stroke-background"
								stroke-width="2"
							/>
							<circle
								cx={xForTime(focusPoint.t)}
								cy={yForTotal(focusPoint.redGold)}
								r="4.5"
								class="fill-rose-500 stroke-background"
								stroke-width="2"
							/>
						{/if}
					{/if}

					<!-- Oś zdarzeń -->
					<line
						x1={PAD_LEFT}
						x2={SVG_WIDTH - PAD_RIGHT}
						y1={TIMELINE_Y}
						y2={TIMELINE_Y}
						class="stroke-border"
					/>
					{#each timeTicks as tick (tick)}
						<text
							x={xForTime(tick)}
							y={SVG_HEIGHT - 8}
							text-anchor="middle"
							class="fill-muted-foreground text-[10px]"
						>
							{formatClock(tick)}
						</text>
					{/each}

					<!-- Podświetlenie aktywnego klastra -->
					{#if activeCluster}
						<rect
							x={activeCluster.minX - 10}
							y={TIMELINE_Y - 22}
							width={activeCluster.maxX - activeCluster.minX + 20}
							height="44"
							rx="6"
							class="fill-accent/70 stroke-foreground/40"
							stroke-width="1"
						/>
					{/if}

					<!-- Znaczniki pojedynczych zdarzeń i klastrów -->
					{#each clusterViews as view (view.cluster.key)}
						{#if view.single}
							<g
								role="button"
								tabindex="0"
								aria-label={view.single.ariaLabel}
								class="cursor-pointer outline-none"
								onpointerenter={() => openCluster(view.cluster)}
								onpointerleave={scheduleClose}
								onfocus={() => openCluster(view.cluster)}
								onblur={scheduleClose}
							>
								<circle cx={view.single.cx} cy={view.single.cy} r="10" fill="transparent" />
								{#if view.single.event.type === 'CHAMPION_KILL'}
									<circle
										cx={view.single.cx}
										cy={view.single.cy}
										r={view.isActive ? 6 : 4.5}
										stroke-width="1.5"
										class={view.single.markerClass}
									/>
								{:else if view.single.event.type === 'BUILDING_KILL'}
									<rect
										x={view.single.cx - view.rectSize / 2}
										y={view.single.cy - view.rectSize / 2}
										width={view.rectSize}
										height={view.rectSize}
										stroke-width="1.5"
										class={view.single.markerClass}
									/>
								{:else}
									<path
										d={`M${view.single.cx} ${view.single.cy - view.diamondRadius}l${view.diamondRadius} ${view.diamondRadius}-${view.diamondRadius} ${view.diamondRadius}-${view.diamondRadius}-${view.diamondRadius}z`}
										stroke-width="1.5"
										class={view.single.markerClass}
									/>
								{/if}
							</g>
						{:else}
							<g
								role="button"
								tabindex="0"
								aria-label={`Grupa ${eventsLabel(view.cluster.items.length)} (${formatClock(view.cluster.minTime)}–${formatClock(view.cluster.maxTime)})`}
								class="cursor-pointer outline-none"
								onpointerenter={() => openCluster(view.cluster)}
								onpointerleave={scheduleClose}
								onfocus={() => openCluster(view.cluster)}
								onblur={scheduleClose}
							>
								<circle cx={view.cluster.centerX} cy={TIMELINE_Y} r="14" fill="transparent" />
								<circle
									cx={view.cluster.centerX}
									cy={TIMELINE_Y}
									r={view.isActive ? 11 : 9.5}
									stroke-width="1.5"
									class={view.dotClass}
								/>
								<text
									x={view.cluster.centerX}
									y={TIMELINE_Y + 3.5}
									text-anchor="middle"
									class="pointer-events-none fill-background text-[10px] font-bold tabular-nums"
								>
									{view.cluster.items.length}
								</text>
							</g>
						{/if}
					{/each}
				</svg>

				<!-- Wizualny tooltip (ikona -> symbol -> ikona) nad osią czasu, nie zasłania kropek -->
				{#if activeEvent}
					<div
						role="tooltip"
						style={`left: ${tooltipPos.x}%;`}
						class="pointer-events-none absolute bottom-[21%] z-20 flex -translate-x-1/2 justify-center"
					>
						<div class="flex items-center gap-2 rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-lg">
							<span class="font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
								{formatClock(activeEvent.event.timestamp)}
							</span>

							<div class="h-5 w-px bg-border" aria-hidden="true"></div>

							{#if activeEvent.event.type === 'CHAMPION_KILL'}
								<div class="flex items-center gap-1.5">
									{#if activeEvent.killer}
										<img
											src={championIconUrl(activeEvent.killer.champ)}
											alt={getChampionName(activeEvent.killer.champ)}
											title={getChampionName(activeEvent.killer.champ)}
											class={`size-8 rounded-md border-2 object-cover ${teamRingClass(activeEvent.team)}`}
										/>
									{:else}
										<span
											class="flex size-8 items-center justify-center rounded-md border-2 bg-muted"
											title="Wieża / Miniony"
										>
											<img
												src={objectiveIconUrl('tower', activeEvent.team === 200 ? 200 : 100)}
												alt="Wieża"
												class="size-5 object-contain"
											/>
										</span>
									{/if}

									<img
										src={killIconUrl()}
										alt=""
										class="size-4 shrink-0 object-contain opacity-90"
									/>

									{#if activeEvent.victim}
										<img
											src={championIconUrl(activeEvent.victim.champ)}
											alt={getChampionName(activeEvent.victim.champ)}
											title={getChampionName(activeEvent.victim.champ)}
											class={`size-8 rounded-md border-2 object-cover opacity-90 grayscale-[35%] ${teamRingClass(activeEvent.victim.team === 100 || activeEvent.victim.team === 200 ? activeEvent.victim.team : null)}`}
										/>
									{/if}

									{#if activeEvent.assists.length > 0}
										<div class="ml-1 flex items-center -space-x-1.5 border-l pl-2">
											{#each activeEvent.assists as assist (assist.pid)}
												<img
													src={championIconUrl(assist.champ)}
													alt={getChampionName(assist.champ)}
													title={getChampionName(assist.champ)}
													class="size-5 rounded-full border border-background object-cover"
												/>
											{/each}
										</div>
									{/if}
								</div>
							{:else if activeEvent.event.type === 'BUILDING_KILL'}
								<div class="flex items-center gap-1.5">
									{#if activeEvent.killer}
										<img
											src={championIconUrl(activeEvent.killer.champ)}
											alt={getChampionName(activeEvent.killer.champ)}
											title={getChampionName(activeEvent.killer.champ)}
											class={`size-8 rounded-md border-2 object-cover ${teamRingClass(activeEvent.team)}`}
										/>
									{:else}
										<span
											class={`size-3 rounded-full ${activeEvent.team === 100 ? 'bg-sky-500' : 'bg-rose-500'}`}
										></span>
									{/if}

									<img
										src={killIconUrl()}
										alt=""
										class="size-4 shrink-0 object-contain opacity-85"
									/>

									<span
										class={`flex size-8 items-center justify-center rounded-md border-2 bg-muted ${teamRingClass(activeEvent.event.teamId === 100 || activeEvent.event.teamId === 200 ? activeEvent.event.teamId : null)}`}
										title={activeEvent.event.buildingType === 'INHIBITOR_BUILDING' ? 'Inhibitor' : 'Wieża'}
									>
										<img
											src={objectiveIconUrl(
												eventObjectIconType(activeEvent.event),
												activeEvent.event.teamId === 200 ? 200 : 100,
											)}
											alt=""
											class="size-5 object-contain"
										/>
									</span>
									{#if activeEvent.event.laneType && LANE_SHORT[activeEvent.event.laneType]}
										<span class="rounded border bg-muted px-1 py-0.5 text-[9px] font-semibold text-muted-foreground">
											{LANE_SHORT[activeEvent.event.laneType]}
										</span>
									{/if}
								</div>
							{:else}
								<div class="flex items-center gap-1.5">
									{#if activeEvent.killer}
										<img
											src={championIconUrl(activeEvent.killer.champ)}
											alt={getChampionName(activeEvent.killer.champ)}
											title={getChampionName(activeEvent.killer.champ)}
											class={`size-8 rounded-md border-2 object-cover ${teamRingClass(activeEvent.team)}`}
										/>
									{/if}

									<img
										src={killIconUrl()}
										alt=""
										class="size-4 shrink-0 object-contain opacity-85"
									/>

									<span
										class={`flex size-8 items-center justify-center rounded-md border-2 bg-muted ${teamRingClass(activeEvent.team)}`}
										title={MONSTER_LABELS[activeEvent.event.monsterType ?? ''] ?? 'Objective'}
									>
										<img
											src={objectiveIconUrl(
												eventObjectIconType(activeEvent.event),
												activeEvent.team === 200 ? 200 : 100,
											)}
											alt=""
											class="size-5 object-contain"
										/>
									</span>
								</div>
							{/if}
						</div>
					</div>
				{/if}
				</div>

				<!-- Stałe miejsce na lokalny zoom (bez przesuwania UI) -->
				<div class="relative mt-2 h-[88px] w-full min-w-[640px]">
					{#if activeCluster}
						{#key activeCluster.key}
							<!-- Łącznik między kropką klastra a powiększeniem -->
							<div
								aria-hidden="true"
								style={`left: ${clusterAnchorPct}%;`}
								class={`pointer-events-none absolute -top-2 h-2.5 w-px -translate-x-1/2 bg-border transition-opacity duration-150 ${
									zoomExpanded ? 'opacity-100' : 'opacity-0'
								}`}
							></div>

							<div
								role="region"
								aria-label="Powiększony wycinek osi czasu"
								onpointerenter={cancelClose}
								onpointerleave={scheduleClose}
								style={`width: ${zoomBoxWidthPx}px; left: clamp(${zoomBoxWidthPx / 2}px, ${clusterAnchorPct}%, calc(100% - ${zoomBoxWidthPx / 2}px));`}
								class={`absolute top-0 origin-top -translate-x-1/2 rounded-lg border bg-muted/40 px-4 py-2.5 shadow-sm transition-all duration-200 ease-out ${
									zoomExpanded ? 'scale-100 opacity-100' : 'scale-y-75 opacity-0'
								}`}
							>
								<div class="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
									<span>{formatClock(activeCluster.minTime)}</span>
									<span class="font-medium text-foreground">
										{eventsLabel(activeCluster.items.length)}
									</span>
									<span>{formatClock(activeCluster.maxTime)}</span>
								</div>

								<div class="relative mx-5 flex h-11 items-center">
									<div
										class={`h-0.5 w-full bg-border transition-transform duration-200 ease-out ${
											zoomExpanded ? 'scale-x-100' : 'scale-x-0'
										}`}
										aria-hidden="true"
									></div>

									{#each zoomedItems as entry (entry.item.key)}
										<button
											type="button"
											aria-label={entry.item.ariaLabel}
											style={`left: ${zoomExpanded ? entry.leftPct : 50}%;`}
											onpointerenter={() => openSingleEvent(entry.item)}
											onfocus={() => openSingleEvent(entry.item)}
											class={`absolute flex size-9 -translate-x-1/2 cursor-pointer items-center justify-center rounded-md border-2 bg-popover shadow-xs transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] hover:z-10 hover:scale-110 ${
												teamRingClass(entry.item.team)
											} ${
												zoomExpanded
													? 'translate-y-0 scale-100 opacity-100'
													: '-translate-y-4 scale-50 opacity-0'
											} ${entry.selected ? 'z-10 scale-110 ring-2 ring-ring' : ''}`}
										>
											{#if entry.item.event.type === 'CHAMPION_KILL'}
												<img
													src={killIconUrl()}
													alt=""
													class="size-4 object-contain"
												/>
											{:else if entry.item.event.type === 'BUILDING_KILL'}
												<img
													src={objectiveIconUrl(
														eventObjectIconType(entry.item.event),
														entry.item.event.teamId === 200 ? 200 : 100,
													)}
													alt=""
													class="size-5 object-contain"
												/>
											{:else}
												<img
													src={objectiveIconUrl(
														eventObjectIconType(entry.item.event),
														entry.item.team === 200 ? 200 : 100,
													)}
													alt=""
													class="size-5 object-contain"
												/>
											{/if}
										</button>
									{/each}
								</div>
							</div>
						{/key}
					{:else if hasClusters}
						<div class="flex h-full items-center justify-center text-[11px] text-muted-foreground/70">
							Najedź na grupę zdarzeń na osi, aby ją rozwinąć.
						</div>
					{/if}
				</div>
			</div>
		{:else}
			<p class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
				Brak zapisanego wykresu złota dla tego meczu. Pobierz mecz ponownie przy pomocy connector.
			</p>
		{/if}
	</div>
</section>
