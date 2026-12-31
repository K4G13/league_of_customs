<script lang="ts" module>
	export interface SelectOption<V extends string = string> {
		value: V;
		label: string;
		description?: string;
		searchText?: string;
		avatarUrl?: string | null;
		avatarFallback?: string;
		badge?: string;
		disabled?: boolean;
	}
</script>

<script lang="ts" generics="V extends string = string">
	import { tick } from 'svelte';
	import { Check, ChevronsUpDown, Search, X } from '@lucide/svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { cn } from '#lib/utils.js';

	let {
		options,
		value = $bindable<V | ''>(''),
		placeholder = 'Wybierz opcję…',
		searchPlaceholder = 'Szukaj…',
		emptyText = 'Brak wyników.',
		searchable = true,
		allowClear = false,
		disabled = false,
		id = undefined,
		ariaLabel = undefined,
		class: className,
		onSelect = undefined,
	}: {
		options: readonly SelectOption<V>[];
		value?: V | '';
		placeholder?: string;
		searchPlaceholder?: string;
		emptyText?: string;
		searchable?: boolean;
		allowClear?: boolean;
		disabled?: boolean;
		id?: string;
		ariaLabel?: string;
		class?: string;
		onSelect?: (value: V | '') => void;
	} = $props();

	let open = $state(false);
	let query = $state('');
	let rootEl: HTMLDivElement | undefined = $state();
	let searchInputEl: HTMLInputElement | undefined = $state();
	const generatedId = $props.id();
	const listboxId = $derived(`${id ?? generatedId}-listbox`);

	const selectedOption = $derived(options.find((option) => option.value === value) ?? null);

	const filteredOptions = $derived.by(() => {
		const normalized = searchable ? query.trim().toLocaleLowerCase('pl-PL') : '';
		if (!normalized) return options;
		return options.filter((option) => {
			const haystack = `${option.label} ${option.description ?? ''} ${option.searchText ?? ''}`.toLocaleLowerCase(
				'pl-PL',
			);
			return haystack.includes(normalized);
		});
	});

	async function openMenu() {
		if (disabled) return;
		open = true;
		query = '';
		if (!searchable) return;
		await tick();
		searchInputEl?.focus();
	}

	function closeMenu() {
		open = false;
		query = '';
	}

	function toggleMenu() {
		if (open) closeMenu();
		else void openMenu();
	}

	function pick(optionValue: V | '') {
		value = optionValue;
		onSelect?.(optionValue);
		closeMenu();
	}

	function handleWindowPointerDown(event: PointerEvent) {
		if (!open || !rootEl) return;
		if (event.target instanceof Node && !rootEl.contains(event.target)) {
			closeMenu();
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && open) {
			event.stopPropagation();
			closeMenu();
		}
	}
</script>

<svelte:window onpointerdown={handleWindowPointerDown} onkeydown={handleKeydown} />

<div bind:this={rootEl} class={cn('relative w-full', className)}>
	<button
		{id}
		type="button"
		role="combobox"
		aria-controls={listboxId}
		aria-expanded={open}
		aria-haspopup="listbox"
		aria-label={ariaLabel ?? placeholder}
		{disabled}
		onclick={toggleMenu}
		class={cn(
			'flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-1 text-left text-sm shadow-xs transition-[color,box-shadow] outline-none hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:hover:bg-input/50',
			!selectedOption && 'text-muted-foreground',
		)}
	>
		<span class="flex min-w-0 items-center gap-2">
			{#if selectedOption}
				{#if selectedOption.avatarUrl}
					<img
						src={selectedOption.avatarUrl}
						alt=""
						class="size-5 shrink-0 rounded-full border object-cover"
					/>
				{:else if selectedOption.avatarFallback}
					<span
						class="flex size-5 shrink-0 items-center justify-center rounded-full border bg-muted text-[10px] font-semibold text-foreground"
						aria-hidden="true"
					>
						{selectedOption.avatarFallback}
					</span>
				{/if}
				<span class="truncate font-medium text-foreground">{selectedOption.label}</span>
				{#if selectedOption.description}
					<span class="hidden truncate text-xs text-muted-foreground sm:inline">
						{selectedOption.description}
					</span>
				{/if}
			{:else}
				<span class="truncate">{placeholder}</span>
			{/if}
		</span>

		<span class="flex shrink-0 items-center gap-1">
			{#if allowClear && selectedOption && !disabled}
				<span
					role="button"
					tabindex="-1"
					aria-label="Wyczyść wybór"
					onclick={(event) => {
						event.stopPropagation();
						pick('');
					}}
					onkeydown={(event) => {
						if (event.key === 'Enter' || event.key === ' ') {
							event.preventDefault();
							event.stopPropagation();
							pick('');
						}
					}}
					class="rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
				>
					<X class="size-3.5" aria-hidden="true" />
				</span>
			{/if}
			<ChevronsUpDown class="size-4 text-muted-foreground opacity-70" aria-hidden="true" />
		</span>
	</button>

	{#if open}
		<div
			class="absolute top-full right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-md"
		>
			{#if searchable}
				<div class="relative flex items-center border-b px-2.5">
					<Search class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
					<input
						bind:this={searchInputEl}
						bind:value={query}
						type="text"
						placeholder={searchPlaceholder}
						aria-label={searchPlaceholder}
						autocomplete="off"
						class="h-9 w-full bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
					/>
					{#if query}
						<button
							type="button"
							aria-label="Wyczyść filtr"
							onclick={() => {
								query = '';
								searchInputEl?.focus();
							}}
							class="cursor-pointer rounded-sm p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
						>
							<X class="size-3.5" aria-hidden="true" />
						</button>
					{/if}
				</div>
			{/if}

			<ul id={listboxId} role="listbox" class="max-h-64 overflow-y-auto p-1">
				{#if allowClear && !query}
					<li>
						<button
							type="button"
							role="option"
							aria-selected={value === ''}
							onclick={() => pick('')}
							class={cn(
								'flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground',
								value === '' && 'bg-accent/70 font-medium',
							)}
						>
							<span class="text-muted-foreground">{placeholder}</span>
							{#if value === ''}
								<Check class="size-4 shrink-0" aria-hidden="true" />
							{/if}
						</button>
					</li>
				{/if}

				{#each filteredOptions as option (option.value)}
					<li>
						<button
							type="button"
							role="option"
							aria-selected={option.value === value}
							disabled={option.disabled}
							onclick={() => pick(option.value)}
							class={cn(
								'flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
								option.value === value && 'bg-accent/70 font-medium',
							)}
						>
							<span class="flex min-w-0 items-center gap-2">
								{#if option.avatarUrl}
									<img
										src={option.avatarUrl}
										alt=""
										class="size-6 shrink-0 rounded-full border object-cover"
									/>
								{:else if option.avatarFallback}
									<span
										class="flex size-6 shrink-0 items-center justify-center rounded-full border bg-muted text-[10px] font-semibold"
										aria-hidden="true"
									>
										{option.avatarFallback}
									</span>
								{/if}
								<span class="min-w-0">
									<span class="block truncate">{option.label}</span>
									{#if option.description}
										<span class="block truncate text-xs font-normal text-muted-foreground">
											{option.description}
										</span>
									{/if}
								</span>
							</span>

							<span class="flex shrink-0 items-center gap-1.5">
								{#if option.badge}
									<Badge variant={option.disabled ? 'secondary' : 'outline'} class="text-[10px]">
										{option.badge}
									</Badge>
								{/if}
								{#if option.value === value}
									<Check class="size-4 shrink-0" aria-hidden="true" />
								{/if}
							</span>
						</button>
					</li>
				{:else}
					<li class="px-2 py-4 text-center text-xs text-muted-foreground">{emptyText}</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>