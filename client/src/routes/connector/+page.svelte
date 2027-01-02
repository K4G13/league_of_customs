<script lang="ts">
	import { CheckCircle2, Download, Plug, RefreshCw, Terminal } from '@lucide/svelte';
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
					label: connectorState.inGame ? 'Połączono · W grze' : 'Połączono z klientem LoL',
					dotClass: 'bg-emerald-500 ring-emerald-500/25',
					description: 'Connector działa i ma połączenie z klientem League of Legends.',
				}
			: connectorState.status === 'no_lol'
				? {
						label: 'Connector aktywny · Brak klienta LoL',
						dotClass: 'bg-amber-500 ring-amber-500/25',
						description: 'Connector odpowiada, ale klient League of Legends jest wyłączony lub ma inną ścieżkę.',
					}
				: {
						label: 'Brak connectora',
						dotClass: 'bg-red-500 ring-red-500/25',
						description: 'Nie wykryto działającego connectora pod adresem 127.0.0.1:5123.',
					},
	);

	async function handleCheck() {
		checking = true;
		try {
			await checkConnector();
		} finally {
			checking = false;
		}
	}
</script>

<section class="space-y-6">
	<div class="space-y-1">
		<h1 class="text-4xl font-semibold tracking-tight poppins">Connector</h1>
		<p class="text-sm text-muted-foreground">
			Pobierz łącznik i skalibruj połączenie z klientem League of Legends.
		</p>
	</div>

	<div class="grid gap-6 md:grid-cols-2">
		<Card>
			<CardHeader>
				<CardTitle class="flex items-center gap-2">
					<Download class="size-5" aria-hidden="true" />
					Pobieranie connectora
				</CardTitle>
				<CardDescription>
					Aplikacja działająca w tle na Windowsie, która odczytuje gry niestandardowe z klienta LoL.
				</CardDescription>
			</CardHeader>
			<CardContent class="space-y-4">
				<Button href="/connector.exe" download="connector.exe" class="w-full sm:w-auto">
					<Download aria-hidden="true" />
					Pobierz connector.exe
				</Button>
				<div class="space-y-2 rounded-lg border bg-muted/20 p-3.5 text-xs text-muted-foreground">
					<p class="font-medium text-foreground">Wykrywanie folderu gry</p>
					<p>
						Przy uruchomieniu connector automatycznie przeszukuje standardowe i popularne foldery
						League of Legends na dyskach <code class="rounded bg-muted px-1">C:</code>–<code class="rounded bg-muted px-1">G:</code>.
					</p>
					<p>
						Jeśli gra jest zainstalowana w niestandardowym miejscu, program zapyta o ścieżkę przy starcie
						i zapisze ją w <code class="rounded bg-muted px-1">connector-config.json</code>.
					</p>
				</div>
			</CardContent>
		</Card>

		<Card>
			<CardHeader class="flex flex-row items-start justify-between gap-3">
				<div class="space-y-1">
					<CardTitle class="flex items-center gap-2">
						<Plug class="size-5" aria-hidden="true" />
						Status i kalibracja
					</CardTitle>
					<CardDescription>{statusMeta.description}</CardDescription>
				</div>
				<Badge variant="outline" class="gap-2">
					<span class={`size-2 rounded-full ring-2 ${statusMeta.dotClass}`} aria-hidden="true"></span>
					{statusMeta.label}
				</Badge>
			</CardHeader>
			<CardContent class="space-y-4">
				<div class="space-y-2 rounded-lg border bg-muted/20 p-3.5 text-xs">
					<div class="flex items-center justify-between gap-2">
						<span class="text-muted-foreground">Adres lokalny</span>
						<code class="font-mono">http://127.0.0.1:5123</code>
					</div>
					<div class="flex items-center justify-between gap-2">
						<span class="text-muted-foreground">Wersja</span>
						<span class="font-medium">{connectorState.version ? `v${connectorState.version}` : '—'}</span>
					</div>
					<div class="flex items-center justify-between gap-2">
						<span class="text-muted-foreground">Klient LoL</span>
						<span class="font-medium">
							{connectorState.status === 'connected' ? 'Połączono' : 'Nie wykryto'}
						</span>
					</div>
				</div>

				<Button variant="outline" size="sm" disabled={checking} onclick={handleCheck}>
					<RefreshCw class={checking ? 'animate-spin' : ''} aria-hidden="true" />
					Sprawdź połączenie
				</Button>
			</CardContent>
		</Card>
	</div>

	<Card>
		<CardHeader>
			<CardTitle class="flex items-center gap-2 text-base">
				<Terminal class="size-4" aria-hidden="true" />
				Instrukcja kalibracji
			</CardTitle>
		</CardHeader>
		<CardContent>
			<ol class="space-y-2.5 text-sm text-muted-foreground">
				<li class="flex items-start gap-2.5">
					<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
					<span>Pobierz i uruchom <code class="rounded bg-muted px-1 text-foreground">connector.exe</code>.</span>
				</li>
				<li class="flex items-start gap-2.5">
					<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
					<span>Jeśli connector nie znajdzie gry automatycznie, wklej ścieżkę do folderu League of Legends w oknie konsoli.</span>
				</li>
				<li class="flex items-start gap-2.5">
					<CheckCircle2 class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
					<span>Uruchom klienta League of Legends i kliknij <strong>Sprawdź połączenie</strong> powyżej.</span>
				</li>
			</ol>
		</CardContent>
	</Card>
</section>
