<script lang="ts">
	import { onMount } from 'svelte';
	import { RefreshCw } from '@lucide/svelte';
	import {
		checkConnector,
		connectorState,
		startConnectorPolling,
	} from '#lib/connector.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';

	let open = $state(false);

	const statusMeta = $derived(
		connectorState.status === 'connected'
			? {
					label: connectorState.inGame ? 'W trakcie gry' : 'Połączono',
					dotClass: 'bg-emerald-500 ring-emerald-500/25',
					connectorText: 'Aktywny',
					clientText: connectorState.inGame ? 'W grze' : 'Połączony',
				}
			: connectorState.status === 'no_lol'
				? {
						label: 'Brak klienta LoL',
						dotClass: 'bg-amber-500 ring-amber-500/25',
						connectorText: 'Aktywny',
						clientText: 'Wyłączony',
					}
				: {
						label: 'Brak connectora',
						dotClass: 'bg-red-500 ring-red-500/25',
						connectorText: 'Rozłączony',
						clientText: 'Brak danych',
					},
	);

	const checkedTime = $derived(
		connectorState.lastChecked
			? new Date(connectorState.lastChecked).toLocaleTimeString('pl-PL', {
					hour: '2-digit',
					minute: '2-digit',
					second: '2-digit',
				})
			: null,
	);

	onMount(() => startConnectorPolling());
</script>

<div
	class="relative"
	role="group"
	onpointerenter={() => (open = true)}
	onpointerleave={() => (open = false)}
	onfocusin={() => (open = true)}
	onfocusout={() => (open = false)}
>
	<Button
		size="icon-sm"
		variant="ghost"
		aria-label={`${statusMeta.label}. ${connectorState.message}`}
		aria-describedby={open ? 'connector-status-popover' : undefined}
		onclick={checkConnector}
	>
		<span class="relative flex size-3 items-center justify-center" aria-hidden="true">
			<span class={`pulse-ring absolute size-2.5 rounded-full ${statusMeta.dotClass}`}></span>
			<span class={`relative z-10 size-2 rounded-full ${statusMeta.dotClass.split(' ')[0]}`}></span>
		</span>
	</Button>

	{#if open}
		<div
			id="connector-status-popover"
			role="tooltip"
			class="absolute top-full right-0 z-50 w-64 pt-2"
		>
			<div class="rounded-lg border bg-popover p-3 text-popover-foreground shadow-md">
				<div class="flex items-center justify-between gap-2 pb-2.5">
					<div class="flex items-center gap-2">
						<span
							class={`size-2.5 shrink-0 rounded-full ring-2 ${statusMeta.dotClass}`}
							aria-hidden="true"
						></span>
						<span class="text-sm font-semibold leading-none">{statusMeta.label}</span>
					</div>
					{#if connectorState.version}
						<span class="rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
							v{connectorState.version}
						</span>
					{/if}
				</div>

				<div class="space-y-1.5 border-t py-2.5 text-xs">
					<div class="flex items-center justify-between gap-2">
						<span class="text-muted-foreground">Connector</span>
						<span class="font-medium">{statusMeta.connectorText}</span>
					</div>
					<div class="flex items-center justify-between gap-2">
						<span class="text-muted-foreground">Klient LoL</span>
						<span class="font-medium">{statusMeta.clientText}</span>
					</div>
					{#if connectorState.summoner}
						<div class="flex items-center justify-between gap-2">
							<span class="text-muted-foreground">Konto</span>
							<span class="truncate font-medium">{connectorState.summoner}</span>
						</div>
					{/if}
					{#if connectorState.status !== 'connected'}
						<p class="pt-1 text-muted-foreground">{connectorState.message}</p>
					{/if}
				</div>

				<div class="flex items-center justify-between gap-2 border-t pt-2 text-[11px] text-muted-foreground">
					<span class="inline-flex items-center gap-1">
						<RefreshCw
							class={connectorState.checking ? 'size-3 animate-spin' : 'size-3'}
							aria-hidden="true"
						/>
						{connectorState.checking ? 'Sprawdzanie…' : 'Kliknij, aby odświeżyć'}
					</span>
					{#if checkedTime}
						<span>{checkedTime}</span>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.pulse-ring {
		animation: soft-pulse 4.5s ease-in-out infinite;
		opacity: 0.25;
		transform: scale(1);
		transform-origin: center;
	}

	@keyframes soft-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.2;
		}

		50% {
			transform: scale(1.5);
			opacity: 0.25;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.pulse-ring {
			animation: none;
		}
	}
</style>