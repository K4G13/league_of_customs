
<script lang="ts">
	import {
		CheckCircle2,
		Download,
		Plug,
		RefreshCw,
		Terminal,
		Monitor,
		Database,
		FileCode2,
		ChevronDown,
	} from '@lucide/svelte';

	import {
		checkConnector,
		connectorState,
	} from '#lib/connector.svelte.js';

	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';

	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle,
	} from '#lib/components/ui/card/index.js';

	let checking = $state(false);

	const statusMeta = $derived(
		connectorState.status === 'connected'
			? {
					label: connectorState.inGame ? 'Połączono · W grze' : 'Połączono',
					dotClass: 'bg-emerald-500 ring-emerald-500/25',
					description: 'Connector działa poprawnie i jest połączony z klientem League of Legends.',
				}
			: connectorState.status === 'no_lol'
				? {
						label: 'Oczekiwanie na grę',
						dotClass: 'bg-amber-500 ring-amber-500/25',
						description: 'Connector działa, ale nie wykrył uruchomionego klienta League of Legends.',
					}
				: {
						label: 'Brak połączenia',
						dotClass: 'bg-red-500 ring-red-500/25',
						description: 'Nie udało się połączyć z connectorem. Sprawdź, czy program jest uruchomiony.',
					},
	);

	async function handleCheck() {
		if (checking) return;

		checking = true;
		try {
			await checkConnector();
		} finally {
			checking = false;
		}
	}
</script>

<section class="space-y-6">
	<!-- PAGE HEADER -->
	<div class="space-y-1">
		<h1 class="text-4xl font-semibold tracking-tight poppins">Connector</h1>
	</div>

	<!-- MAIN CARDS -->
	<div class="grid items-stretch gap-6 md:grid-cols-2">
		<!-- DOWNLOAD -->
		<Card class="flex flex-col">
			<CardContent class="flex flex-1 flex-col gap-5 p-5 sm:p-6">
				<div class="flex items-center justify-between gap-3">
					<h2 class="text-3xl font-semibold tracking-tight">
						Download
					</h2>

					<Badge variant="outline" class="shrink-0 gap-1.5">
						<Monitor class="size-3.5" aria-hidden="true" />
						Windows
					</Badge>
				</div>

				<div class="flex items-center gap-3 rounded-lg border bg-muted/20 p-3">
					<div class="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background">
						<FileCode2 class="size-4 text-primary" aria-hidden="true" />
					</div>

					<div class="min-w-0 flex-1">
						<p class="truncate text-sm font-medium">connector.exe</p>
						<p class="text-xs text-muted-foreground">Windows · .exe</p>
					</div>

					<Button
						href="/connector.exe"
						download="connector.exe"
						size="sm"
						class="shrink-0 gap-2"
					>
						<Download class="size-4" aria-hidden="true" />
						Pobierz
					</Button>
				</div>
			</CardContent>
		</Card>

		<!-- CONNECTION -->
		<Card class="flex flex-col">
			<CardHeader class="flex flex-row items-start justify-between gap-3">
				<div class="min-w-0 space-y-1">
					<CardTitle class="flex items-center gap-2">
						<Plug class="size-5 shrink-0" aria-hidden="true" />
						Połączenie
					</CardTitle>

					<CardDescription>{statusMeta.description}</CardDescription>
				</div>

				<Badge variant="outline" class="shrink-0 gap-2">
					<span
						class={`size-2 rounded-full ring-2 ${statusMeta.dotClass}`}
						aria-hidden="true"
					></span>
					{statusMeta.label}
				</Badge>
			</CardHeader>

			<CardContent class="flex flex-1 flex-col justify-between gap-4">
				<div class="space-y-2 rounded-lg border bg-muted/20 p-3.5 text-xs">
					<div class="flex items-center justify-between gap-2">
						<span class="text-muted-foreground">Adres lokalny</span>
						<code class="font-mono">127.0.0.1:5123</code>
					</div>

					<div class="flex items-center justify-between gap-2">
						<span class="text-muted-foreground">Wersja</span>
						<span class="font-medium">
							{connectorState.version ? `v${connectorState.version}` : '—'}
						</span>
					</div>

					<div class="flex items-center justify-between gap-2">
						<span class="text-muted-foreground">Klient LoL</span>
						<span class="font-medium">
							{connectorState.status === 'connected' ? 'Wykryty' : 'Niewykryty'}
						</span>
					</div>
				</div>

				<Button
					variant="outline"
					size="sm"
					disabled={checking}
					onclick={handleCheck}
					class="self-center transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
				>
					<RefreshCw class={checking ? 'animate-spin' : ''} aria-hidden="true" />
					{checking ? 'Sprawdzanie…' : 'Sprawdź połączenie'}
				</Button>
			</CardContent>
		</Card>
	</div>

	<!-- COLLAPSIBLE SECTIONS -->
	<div class="space-y-3">
		<!-- ABOUT CONNECTOR -->
		<details class="collapsible group rounded-xl border bg-card">
			<summary class="flex cursor-pointer list-none items-center justify-between gap-4 p-4 [&::-webkit-details-marker]:hidden">
				<div class="flex min-w-0 items-center gap-3">
					<div class="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/30">
						<Plug class="size-4 text-primary" aria-hidden="true" />
					</div>

					<div class="min-w-0 space-y-0.5">
						<p class="text-sm font-semibold">Do czego służy Connector?</p>
						<p class="text-xs text-muted-foreground">
							Poznaj jego możliwości i sposób działania.
						</p>
					</div>
				</div>

				<ChevronDown class="size-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-in-out group-open:rotate-180" />
			</summary>

			<div class="details-content">
				<div class="border-t px-4 py-4">
					<p class="text-sm leading-relaxed text-muted-foreground">
						Connector to niewielki program działający w tle systemu Windows.
						Łączy aplikację z klientem League of Legends i umożliwia odczytywanie
						informacji o grach niestandardowych. Dzięki temu dane z rozgrywek
						mogą być automatycznie przekazywane do aplikacji bez konieczności
						ręcznego ich wprowadzania.
					</p>

					<div class="mt-4 grid gap-3 sm:grid-cols-2">
						<div class="flex items-start gap-3 rounded-lg border bg-muted/20 p-3">
							<div class="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background">
								<Database class="size-4 text-primary" aria-hidden="true" />
							</div>

							<div class="space-y-1">
								<p class="text-sm font-medium">Odczyt danych</p>
								<p class="text-xs leading-relaxed text-muted-foreground">
									Pobiera informacje o grach niestandardowych z klienta LoL.
								</p>
							</div>
						</div>

						<div class="flex items-start gap-3 rounded-lg border bg-muted/20 p-3">
							<div class="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background">
								<Monitor class="size-4 text-primary" aria-hidden="true" />
							</div>

							<div class="space-y-1">
								<p class="text-sm font-medium">Praca w tle</p>
								<p class="text-xs leading-relaxed text-muted-foreground">
									Działa lokalnie na komputerze i udostępnia dane aplikacji.
								</p>
							</div>
						</div>
					</div>
				</div>
			</div>
		</details>

		<!-- INSTRUCTIONS -->
		<details class="collapsible group rounded-xl border bg-card">
			<summary class="flex cursor-pointer list-none items-center justify-between gap-4 p-4 [&::-webkit-details-marker]:hidden">
				<div class="flex min-w-0 items-center gap-3">
					<div class="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/30">
						<Terminal class="size-4 text-primary" aria-hidden="true" />
					</div>

					<div class="min-w-0 space-y-0.5">
						<p class="text-sm font-semibold">Jak uruchomić connector?</p>
						<p class="text-xs text-muted-foreground">
							Instrukcja konfiguracji krok po kroku.
						</p>
					</div>
				</div>

				<ChevronDown class="size-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-in-out group-open:rotate-180" />
			</summary>

			<div class="details-content">
				<div class="border-t px-4 py-4">
					<ol class="space-y-4 text-sm text-muted-foreground">
						<li class="flex items-start gap-2.5">
							<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />

							<div class="space-y-1">
								<p class="font-medium text-foreground">Pobierz i uruchom program</p>
								<p>
									Pobierz
									<code class="rounded bg-muted px-1 text-foreground">connector.exe</code>
									i uruchom go. Program powinien działać w tle podczas korzystania z aplikacji.
								</p>
							</div>
						</li>

						<li class="flex items-start gap-2.5">
							<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />

							<div class="space-y-1">
								<p class="font-medium text-foreground">Wskaż folder gry</p>
								<p>
									Connector automatycznie szuka folderu League of Legends
									w popularnych lokalizacjach na dyskach od
									<code class="rounded bg-muted px-1 text-foreground">C:\</code>
									do
									<code class="rounded bg-muted px-1 text-foreground">G:\</code>.
								</p>
								<p>
									Jeśli gra znajduje się w innym miejscu, program poprosi Cię o wskazanie
									folderu. Ścieżka zostanie zapisana w pliku
									<code class="rounded bg-muted px-1 text-foreground">connector-config.json</code>,
									dzięki czemu nie trzeba będzie podawać jej ponownie.
								</p>
							</div>
						</li>

						<li class="flex items-start gap-2.5">
							<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />

							<div class="space-y-1">
								<p class="font-medium text-foreground">Uruchom League of Legends</p>
								<p>Upewnij się, że klient gry jest uruchomiony.</p>
							</div>
						</li>

						<li class="flex items-start gap-2.5">
							<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />

							<div class="space-y-1">
								<p class="font-medium text-foreground">Sprawdź połączenie</p>
								<p>
									Kliknij
									<strong class="text-foreground">Sprawdź połączenie</strong>
									w karcie Połączenie. Jeśli wszystko działa poprawnie,
									status zmieni się na „Połączono”.
								</p>
							</div>
						</li>
					</ol>
				</div>
			</div>
		</details>
	</div>
</section>

<style>
	.collapsible::details-content {
		height: 0;
		overflow: clip;
		transition:
			height 300ms ease,
			content-visibility 300ms allow-discrete;
	}

	.collapsible[open]::details-content {
		height: auto;
	}

	@media (prefers-reduced-motion: reduce) {
		.collapsible::details-content {
			transition: none;
		}
	}
</style>
