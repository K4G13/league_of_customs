<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Chart as LayerChart } from 'layerchart';
	import { roleIconUrl, ROLE_LABELS, ROLE_ORDER, type GameRole } from '#lib/assets.js';
	import { percentage } from '#lib/game-data.js';
	import * as Chart from '#lib/components/ui/chart/index.js';

	let { counts, ariaLabel, compact = false }: {
		counts: Partial<Record<GameRole, number>>;
		ariaLabel: string;
		compact?: boolean;
	} = $props();

	const chartConfig = {
		value: {
			label: 'Udział',
			color: 'var(--primary)',
		},
	} satisfies Chart.ChartConfig;
	const chartSeries = [
		{
			key: 'value',
			label: 'Udział',
			color: 'var(--color-value)',
		},
	];
	let chartContext = $state<ComponentProps<typeof LayerChart>['context']>();

	const points = $derived.by(() => {
		const total = ROLE_ORDER.reduce((sum, role) => sum + (counts[role] ?? 0), 0);
		return ROLE_ORDER.map((role, index) => {
			const angle = (index / ROLE_ORDER.length) * Math.PI * 2 - Math.PI / 2;
			const value = total > 0 ? (counts[role] ?? 0) / total : 0;
			return {
				role,
				label: ROLE_LABELS[role],
				value,
				x: 160 + Math.cos(angle) * 88,
				y: 130 + Math.sin(angle) * 88,
				pointX: 160 + Math.cos(angle) * 88 * value,
				pointY: 130 + Math.sin(angle) * 88 * value,
			};
		});
	});
	const grid = [0.25, 0.5, 0.75, 1].map((level) =>
		ROLE_ORDER.map((_, index) => {
			const angle = (index / ROLE_ORDER.length) * Math.PI * 2 - Math.PI / 2;
			return `${160 + Math.cos(angle) * 88 * level},${130 + Math.sin(angle) * 88 * level}`;
		}).join(' '),
	);
	const polygon = $derived(points.map((point) => `${point.pointX},${point.pointY}`).join(' '));

	function showTooltip(event: PointerEvent, point: (typeof points)[number]) {
		chartContext?.tooltip.show(event, point);
	}

	function hideTooltip(event: PointerEvent) {
		chartContext?.tooltip.hide(event);
	}
</script>

<Chart.Container
	config={chartConfig}
	class={`mx-auto w-full !aspect-auto ${compact ? 'h-[210px] max-w-[280px]' : 'h-[260px] max-w-sm'}`}
>
	<LayerChart
		data={points}
		x="label"
		y="value"
		series={chartSeries}
		bind:context={chartContext}
		grid={false}
		axis={false}
		rule={false}
		points={false}
		highlight={false}
		tooltipContext={{ mode: 'manual' }}
		class="h-full w-full"
	>
		{#snippet marks()}
			<svg
				viewBox="0 0 320 260"
				class="h-full w-full"
				role="img"
				aria-label={ariaLabel}
			>
				{#each grid as gridPoints, index (index)}
					<polygon
						points={gridPoints}
						fill="none"
						stroke="currentColor"
						stroke-opacity="0.14"
					/>
				{/each}
				{#each points as point (point.role)}
					<line
						x1="160"
						y1="130"
						x2={point.x}
						y2={point.y}
						stroke="currentColor"
						stroke-opacity="0.18"
					/>
				{/each}
				<polygon
					points={polygon}
					fill="var(--color-value)"
					fill-opacity="0.2"
					stroke="var(--color-value)"
					stroke-width="2"
				/>
				{#each points as point (point.role)}
					<circle
						cx={point.pointX}
						cy={point.pointY}
						r="5"
						fill="var(--color-value)"
						stroke="var(--background)"
						stroke-width="2"
						role="img"
						aria-label={`${point.label}: ${percentage(point.value)}`}
						onpointerenter={(event) => showTooltip(event, point)}
						onpointermove={(event) => showTooltip(event, point)}
						onpointerleave={hideTooltip}
					/>
					<image
						href={roleIconUrl(point.role) ?? ''}
						x={point.x - 9}
						y={point.y - 9}
						width="18"
						height="18"
						aria-label={point.label}
					/>
				{/each}
			</svg>
		{/snippet}
		{#snippet tooltip()}
			<Chart.Tooltip>
				{#snippet formatter({ value })}
					<span class="font-mono font-medium tabular-nums">{percentage(Number(value))}</span>
				{/snippet}
			</Chart.Tooltip>
		{/snippet}
	</LayerChart>
</Chart.Container>
