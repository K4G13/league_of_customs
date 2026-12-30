<script lang="ts" generics="Field extends string">
	import { ArrowDown, ArrowUp, ArrowUpDown } from '@lucide/svelte';
	import type { SortDirection } from '#lib/sorting.js';
	import { cn } from '#lib/utils.js';

	let {
		field,
		label,
		sortField,
		sortDirection,
		align = 'left',
		onSort,
		class: className,
	}: {
		field: Field;
		label: string;
		sortField: Field | null;
		sortDirection: SortDirection;
		align?: 'left' | 'center' | 'right';
		onSort: (field: Field) => void;
		class?: string;
	} = $props();

	const active = $derived(sortField === field);
	const alignClass = $derived(
		align === 'right'
			? 'justify-end'
			: align === 'center'
				? 'justify-center'
				: 'justify-start',
	);
</script>

<button
	type="button"
	onclick={() => onSort(field)}
	aria-label={`Sortuj po ${label} (${active && sortDirection === 'desc' ? 'rosnąco' : 'malejąco'})`}
	aria-pressed={active}
	class={cn(
		'inline-flex w-full cursor-pointer items-center gap-1 text-xs font-medium transition-colors hover:text-foreground',
		alignClass,
		active ? 'text-foreground' : 'text-muted-foreground',
		className,
	)}
>
	<span>{label}</span>
	{#if active}
		{#if sortDirection === 'asc'}
			<ArrowUp class="size-3 shrink-0" aria-hidden="true" />
		{:else}
			<ArrowDown class="size-3 shrink-0" aria-hidden="true" />
		{/if}
	{:else}
		<ArrowUpDown class="size-3 shrink-0 opacity-60" aria-hidden="true" />
	{/if}
</button>
