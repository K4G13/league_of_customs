<script lang="ts">
	import { page } from '$app/state';
	import { AlertTriangle, ArrowLeft } from '@lucide/svelte';
	import { Button } from '#lib/components/ui/button/index.js';

	const isNotFound = $derived(page.status === 404);
</script>

<section
	role="alert"
	class="mx-auto flex max-w-md flex-col items-center gap-4 rounded-xl border bg-card p-8 text-center text-card-foreground shadow-sm"
>
	<div class="flex size-12 items-center justify-center rounded-full border bg-muted">
		<AlertTriangle class="size-6 text-destructive" aria-hidden="true" />
	</div>

	<div class="space-y-1.5">
		<p class="text-sm font-medium text-muted-foreground">Błąd {page.status}</p>
		<h1 class="text-2xl font-semibold tracking-tight">
			{isNotFound ? 'Ups! Coś tu nie działa' : 'Wystąpił problem'}
		</h1>
		<p class="text-sm text-muted-foreground">
			{#if isNotFound}
				Strona, której szukasz, nie istnieje lub nie została jeszcze wdrożona.
			{:else}
				{page.error?.message || 'Nie udało się załadować strony. Spróbuj ponownie później.'}
			{/if}
		</p>
	</div>

	<Button href="/">
		<ArrowLeft aria-hidden="true" />
		Wróć na stronę główną
	</Button>
</section>
