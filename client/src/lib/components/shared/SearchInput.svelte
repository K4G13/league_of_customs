<script lang="ts">
	import { Search, X } from '@lucide/svelte';
	import { Input } from '#lib/components/ui/input/index.js';
	import { cn } from '#lib/utils.js';

	let {
		value = $bindable(''),
		placeholder = 'Szukaj…',
		id = undefined,
		disabled = false,
		class: className,
		ariaLabel = undefined,
	}: {
		value?: string;
		placeholder?: string;
		id?: string;
		disabled?: boolean;
		class?: string;
		ariaLabel?: string;
	} = $props();
</script>

<div class={cn('relative w-full', className)}>
	<Search
		class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
		aria-hidden="true"
	/>
	<Input
		{id}
		bind:value
		{placeholder}
		{disabled}
		aria-label={ariaLabel ?? placeholder}
		autocomplete="off"
		class={cn('pl-8', value ? 'pr-8' : undefined)}
	/>
	{#if value && !disabled}
		<button
			type="button"
			aria-label="Wyczyść wyszukiwanie"
			onclick={() => (value = '')}
			class="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
		>
			<X class="size-3.5" aria-hidden="true" />
		</button>
	{/if}
</div>
