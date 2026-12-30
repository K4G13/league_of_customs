<script lang="ts">
	import {
		Check,
		CheckCircle2,
		Copy,
		Database,
		Eye,
		EyeOff,
		Link2,
		RefreshCw,
		Save,
		Shield,
		Terminal,
		Trash2,
		Unlink,
		Users,
	} from '@lucide/svelte';
	import { profileIconUrl } from '#lib/assets.js';
	import {
		authState,
		deleteAllMatches,
		deleteMatch,
		getActiveMatches,
		getCurrentMember,
		getEffectiveUser,
		refreshMembers,
		saveDiscordConfig,
		saveLinkedAccount,
		setMatchExcluded,
		unlinkAllAccounts,
	} from '#lib/auth.svelte.js';
	import { championState } from '#lib/champions.svelte.js';
	import { collectUniquePlayers } from '#lib/players.js';
	import { preferencesState, setPlayerDisplayMode } from '#lib/preferences.svelte.js';
	import PlayerIdentity from '#lib/components/shared/PlayerIdentity.svelte';
	import SearchInput from '#lib/components/shared/SearchInput.svelte';
	import SearchableSelect, {
		type SelectOption,
	} from '#lib/components/shared/SearchableSelect.svelte';
	import SortableHeader from '#lib/components/shared/SortableHeader.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle,
	} from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { nextSort, sortRows, type SortState } from '#lib/sorting.js';
	import type { PlayerDisplayMode } from '#lib/types.js';

	type LinkedSortField = 'nick' | 'lol';
	type MatchSortField = 'date' | 'id';

	let selectedPuuid = $state('');
	let guildId = $state('');
	let roleName = $state('');

	let linkStatus = $state({ text: '', isError: false });
	let displayStatus = $state({ text: '', isError: false });
	let adminStatus = $state({ text: '', isError: false });
	let dbStatus = $state({ text: '', isError: false });
	let copied = $state(false);

	let savingLink = $state(false);
	let savingConfig = $state(false);
	let unlinkingAll = $state(false);
	let refreshingMembers = $state(false);
	let deletingId = $state<string | null>(null);
	let togglingExcludeId = $state<string | null>(null);
	let deletingAll = $state(false);

	let linkedSearch = $state('');
	let matchSearch = $state('');
	let linkedSort = $state<SortState<LinkedSortField>>({ field: 'nick', direction: 'asc' });
	let matchSort = $state<SortState<MatchSortField>>({ field: 'date', direction: 'desc' });

	const viewUser = $derived(getEffectiveUser());

	$effect(() => {
		selectedPuuid = authState.user.puuid ?? '';
	});

	$effect(() => {
		guildId = authState.user.guild ?? '';
		roleName = authState.user.role ?? '';
	});

	const activeMatches = $derived(getActiveMatches());
	const excludedCount = $derived(authState.matches.length - activeMatches.length);
	const players = $derived(collectUniquePlayers(activeMatches));
	const currentMember = $derived(getCurrentMember());
	const linkedPlayer = $derived(
		players.find((player) => player.key === authState.user.puuid) ?? null,
	);
	const hasUnsavedLink = $derived(selectedPuuid !== (authState.user.puuid ?? ''));

	const displayModeOptions: SelectOption<PlayerDisplayMode>[] = [
		{
			value: 'league',
			label: 'League of Legends',
			description: 'Pokazuj nick i ikonę z LoL (domyślnie)',
			searchText: 'lol league of legends domyslnie',
		},
		{
			value: 'discord',
			label: 'Discord',
			description: 'Pokazuj nick i avatar z serwera Discord',
			searchText: 'dc discord serwer',
		},
		{
			value: 'both',
			label: 'Discord i League of Legends',
			description: 'Pokazuj obie tożsamości naraz',
			searchText: 'oba both razem discord lol',
		},
	];

	function ownerOf(puuid: string) {
		return authState.members.find((member) => member.puuid === puuid) ?? null;
	}

	function gamesLabel(count: number): string {
		if (count === 1) return '1 gra';
		const last = count % 10;
		const lastTwo = count % 100;
		if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} gry`;
		return `${count} gier`;
	}

	const lolAccountOptions = $derived<SelectOption<string>[]>(
		players.map((player) => {
			const owner = ownerOf(player.key);
			const takenByOther = Boolean(owner && owner.id !== authState.user.id);
			const isMine = Boolean(owner && owner.id === authState.user.id);
			return {
				value: player.key,
				label: player.name,
				description: gamesLabel(player.games),
				searchText: `${player.name} ${owner?.nick ?? ''}`,
				avatarUrl: profileIconUrl(championState.version, player.avatar),
				avatarFallback: player.name.charAt(0).toUpperCase(),
				badge: takenByOther ? `Zajęte: ${owner?.nick ?? 'inny'}` : isMine ? 'Twoje' : undefined,
				disabled: takenByOther,
			};
		}),
	);

	const linkedMembers = $derived.by(() => {
		const query = linkedSearch.trim().toLocaleLowerCase('pl-PL');
		const rows = authState.members
			.filter((member) => Boolean(member.puuid))
			.map((member) => ({
				member,
				player: players.find((item) => item.key === member.puuid) ?? null,
			}))
			.filter(({ member, player }) => {
				if (!query) return true;
				return `${member.nick} ${player?.name ?? ''}`.toLocaleLowerCase('pl-PL').includes(query);
			});

		return sortRows(rows, linkedSort, (row, field) =>
			field === 'nick' ? row.member.nick : (row.player?.name ?? ''),
		);
	});

	const filteredMatches = $derived.by(() => {
		const query = matchSearch.trim().toLocaleLowerCase('pl-PL');
		const rows = authState.matches.filter((match) => {
			if (!query) return true;
			const dateStr = match.date ? new Date(match.date).toLocaleString('pl-PL') : '';
			const statusLabel = match.excluded ? 'wykluczony ukryty' : 'aktywny';
			return `${match.id} ${dateStr} ${match.squad ?? ''} ${statusLabel}`
				.toLocaleLowerCase('pl-PL')
				.includes(query);
		});

		return sortRows(rows, matchSort, (match, field) =>
			field === 'id' ? String(match.id) : (match.date ?? 0),
		);
	});

	const connectorCommand = $derived(
		typeof window !== 'undefined'
			? `connector2.exe ${window.location.origin}`
			: 'connector2.exe http://localhost:3000',
	);

	function handleDisplayModeChange(nextValue: PlayerDisplayMode | '') {
		if (!nextValue) return;
		displayStatus = { text: '', isError: false };
		try {
			setPlayerDisplayMode(nextValue);
			displayStatus = { text: 'Zapisano sposób wyświetlania graczy.', isError: false };
		} catch (error) {
			displayStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się zapisać ustawienia.',
				isError: true,
			};
		}
	}

	async function handleSaveLink() {
		savingLink = true;
		linkStatus = { text: '', isError: false };
		try {
			await saveLinkedAccount(selectedPuuid || null);
			linkStatus = {
				text: selectedPuuid
					? 'Konto League of Legends zostało połączone.'
					: 'Odłączono konto League of Legends.',
				isError: false,
			};
		} catch (error) {
			linkStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się zapisać połączenia kont.',
				isError: true,
			};
		} finally {
			savingLink = false;
		}
	}

	async function handleUnlinkSelf() {
		savingLink = true;
		linkStatus = { text: '', isError: false };
		try {
			await saveLinkedAccount(null);
			selectedPuuid = '';
			linkStatus = { text: 'Odłączono konto League of Legends.', isError: false };
		} catch (error) {
			linkStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się odłączyć konta.',
				isError: true,
			};
		} finally {
			savingLink = false;
		}
	}

	async function handleSaveConfig() {
		savingConfig = true;
		adminStatus = { text: '', isError: false };
		try {
			const result = await saveDiscordConfig(guildId.trim(), roleName.trim());
			adminStatus = {
				text: `Zapisano konfigurację. Użytkownicy z wymaganą rolą: ${result.count}.`,
				isError: false,
			};
		} catch (error) {
			adminStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się zapisać konfiguracji.',
				isError: true,
			};
		} finally {
			savingConfig = false;
		}
	}

	async function handleUnlinkAll() {
		if (!window.confirm('Odpiąć wszystkim użytkownikom konta LoL?')) return;
		unlinkingAll = true;
		adminStatus = { text: '', isError: false };
		try {
			await unlinkAllAccounts();
			adminStatus = { text: 'Odpięto wszystkie konta LoL.', isError: false };
		} catch (error) {
			adminStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się odpiąć kont.',
				isError: true,
			};
		} finally {
			unlinkingAll = false;
		}
	}

	async function handleRefreshMembers() {
		refreshingMembers = true;
		adminStatus = { text: '', isError: false };
		try {
			await refreshMembers();
			adminStatus = { text: 'Lista członków została odświeżona.', isError: false };
		} catch (error) {
			adminStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się odświeżyć listy.',
				isError: true,
			};
		} finally {
			refreshingMembers = false;
		}
	}

	async function handleToggleExclude(matchId: string, excluded: boolean) {
		togglingExcludeId = matchId;
		dbStatus = { text: '', isError: false };
		try {
			await setMatchExcluded(matchId, excluded);
			dbStatus = {
				text: excluded
					? `Wykluczono mecz ${matchId} (zostaje w bazie, ale nie jest liczony).`
					: `Przywrócono mecz ${matchId} do historii i statystyk.`,
				isError: false,
			};
		} catch (error) {
			dbStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się zmienić statusu meczu.',
				isError: true,
			};
		} finally {
			togglingExcludeId = null;
		}
	}

	async function handleDeleteMatch(matchId: string) {
		if (!window.confirm(`Usunąć mecz ${matchId}?`)) return;
		deletingId = matchId;
		dbStatus = { text: '', isError: false };
		try {
			await deleteMatch(matchId);
			dbStatus = { text: `Usunięto mecz ${matchId}.`, isError: false };
		} catch (error) {
			dbStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się usunąć meczu.',
				isError: true,
			};
		} finally {
			deletingId = null;
		}
	}

	async function handleDeleteAllMatches() {
		if (!window.confirm('Usunąć wszystkie mecze z bazy? Tego nie da się cofnąć.')) return;
		deletingAll = true;
		dbStatus = { text: '', isError: false };
		try {
			await deleteAllMatches();
			dbStatus = { text: 'Usunięto wszystkie mecze.', isError: false };
		} catch (error) {
			dbStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się usunąć meczów.',
				isError: true,
			};
		} finally {
			deletingAll = false;
		}
	}

	async function copyConnectorCommand() {
		try {
			await navigator.clipboard.writeText(connectorCommand);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			copied = false;
		}
	}
</script>

<section class="mx-auto max-w-4xl space-y-6">
	<div class="space-y-1">
		<h1 class="text-2xl font-semibold tracking-tight">Ustawienia</h1>
		<p class="text-sm text-muted-foreground">
			Zarządzaj wyświetlaniem graczy, połączeniem konta oraz konfiguracją serwera.
		</p>
	</div>

	<!-- Wyświetlanie graczy -->
	<Card>
		<CardHeader>
			<CardTitle class="flex items-center gap-2">
				<Eye class="size-4 text-muted-foreground" aria-hidden="true" />
				Wyświetlanie graczy
			</CardTitle>
			<CardDescription>
				Wybierz, który nick i ikona mają się pokazywać w rankingu, drużynach i tabelach. Zapisywane
				lokalnie w tej przeglądarce.
			</CardDescription>
		</CardHeader>
		<CardContent class="space-y-3">
			<div class="max-w-md space-y-1.5">
				<label for="display-mode-select" class="text-xs font-medium text-muted-foreground">
					Tryb wyświetlania
				</label>
				<SearchableSelect
					id="display-mode-select"
					options={displayModeOptions}
					value={preferencesState.playerDisplayMode}
					searchPlaceholder="Filtruj tryb…"
					onSelect={(val) => handleDisplayModeChange(val as PlayerDisplayMode)}
				/>
			</div>

			{#if displayStatus.text}
				<p
					role="status"
					class={displayStatus.isError
						? 'text-xs text-destructive'
						: 'text-xs text-emerald-600 dark:text-emerald-400'}
				>
					{displayStatus.text}
				</p>
			{/if}
			{#if preferencesState.error}
				<p role="alert" class="text-xs text-destructive">{preferencesState.error}</p>
			{/if}
		</CardContent>
	</Card>

	<!-- Połączenie konta Discord ↔ LoL -->
	{#if authState.user.member}
		<Card>
			<CardHeader class="flex flex-row items-start justify-between gap-3">
				<div class="space-y-1.5">
					<CardTitle class="flex items-center gap-2">
						<Link2 class="size-4 text-muted-foreground" aria-hidden="true" />
						Moje konto League of Legends
					</CardTitle>
					<CardDescription>
						Konto Discord:
						<span class="font-medium text-foreground">
							{currentMember?.nick ?? 'Użytkownik Discord'}
						</span>
					</CardDescription>
				</div>

				{#if authState.user.puuid}
					<Badge variant="success">
						<CheckCircle2 aria-hidden="true" />
						Połączono
					</Badge>
				{:else}
					<Badge variant="secondary">Niepołączono</Badge>
				{/if}
			</CardHeader>

			<CardContent class="space-y-4">
				{#if authState.user.puuid}
					<div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3">
						<div class="flex min-w-0 items-center gap-3">
							{#if profileIconUrl(championState.version, linkedPlayer?.avatar)}
								<img
									src={profileIconUrl(championState.version, linkedPlayer?.avatar)}
									alt=""
									class="size-9 shrink-0 rounded-full border object-cover"
								/>
							{:else}
								<span
									class="flex size-9 shrink-0 items-center justify-center rounded-full border bg-background text-xs font-semibold"
									aria-hidden="true"
								>
									{(linkedPlayer?.name ?? 'L').charAt(0).toUpperCase()}
								</span>
							{/if}
							<div class="min-w-0">
								<p class="truncate text-sm font-semibold leading-tight">
									{linkedPlayer?.name ?? 'Połączone konto LoL'}
								</p>
								<p class="text-xs text-muted-foreground">
									{linkedPlayer ? `${gamesLabel(linkedPlayer.games)} w bazie` : 'Brak gier w bazie'}
								</p>
							</div>
						</div>

						<Button size="sm" disabled={savingLink} onclick={handleUnlinkSelf}>
							<Unlink aria-hidden="true" />
							Odłącz
						</Button>
					</div>
				{/if}

				{#if players.length === 0}
					<div class="rounded-lg border border-dashed bg-muted/25 p-4 text-center text-xs text-muted-foreground">
						Brak graczy w bazie meczów. Dodaj najpierw mecze, aby powiązać konto LoL.
					</div>
				{:else}
					<div class="space-y-1.5">
						<label for="lol-account-combobox" class="text-xs font-medium text-muted-foreground">
							Wybierz konto LoL
						</label>
						<div class="flex flex-col gap-2 sm:flex-row">
							<SearchableSelect
								id="lol-account-combobox"
								bind:value={selectedPuuid}
								options={lolAccountOptions}
								placeholder="Wybierz konto League of Legends…"
								searchPlaceholder="Szukaj po nicku LoL lub Discord…"
								emptyText="Nie znaleziono gracza."
								allowClear
								disabled={savingLink}
							/>
							<Button
								class="shrink-0"
								disabled={savingLink || !hasUnsavedLink}
								onclick={handleSaveLink}
							>
								<Save aria-hidden="true" />
								Zapisz konto
							</Button>
						</div>
					</div>
				{/if}

				{#if linkStatus.text}
					<p
						role="status"
						class={linkStatus.isError
							? 'text-xs text-destructive'
							: 'text-xs text-emerald-600 dark:text-emerald-400'}
					>
						{linkStatus.text}
					</p>
				{/if}
			</CardContent>
		</Card>
	{/if}

	<!-- Panel administratora -->
	{#if viewUser.admin}
		<Card>
			<CardHeader>
				<CardTitle class="flex items-center gap-2">
					<Shield class="size-4 text-muted-foreground" aria-hidden="true" />
					Konfiguracja Discord (Administrator)
				</CardTitle>
				<CardDescription>
					Ustaw ID serwera oraz dokładną nazwę roli uprawniającej do korzystania z aplikacji.
				</CardDescription>
			</CardHeader>
			<CardContent class="space-y-4">
				<div class="grid gap-3 sm:grid-cols-2">
					<div class="space-y-1.5">
						<label for="discord-guild-id" class="text-xs font-medium text-muted-foreground">
							ID serwera Discord
						</label>
						<Input
							id="discord-guild-id"
							bind:value={guildId}
							placeholder="np. 123456789012345678"
						/>
					</div>
					<div class="space-y-1.5">
						<label for="discord-role-name" class="text-xs font-medium text-muted-foreground">
							Nazwa roli
						</label>
						<Input id="discord-role-name" bind:value={roleName} placeholder="np. Customy" />
					</div>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<Button disabled={savingConfig} onclick={handleSaveConfig}>
						<Save aria-hidden="true" />
						Zapisz konfigurację
					</Button>
					<Button variant="destructive" disabled={unlinkingAll} onclick={handleUnlinkAll}>
						<Unlink aria-hidden="true" />
						Odepnij wszystkie konta
					</Button>
				</div>

				{#if adminStatus.text}
					<p
						role="status"
						class={adminStatus.isError
							? 'text-xs text-destructive'
							: 'text-xs text-emerald-600 dark:text-emerald-400'}
					>
						{adminStatus.text}
					</p>
				{/if}
				{#if authState.memberError}
					<p role="alert" class="text-xs text-destructive">{authState.memberError}</p>
				{/if}
			</CardContent>
		</Card>

		<!-- Połączone konta -->
		<Card>
			<CardHeader class="flex flex-row flex-wrap items-center justify-between gap-3">
				<div class="space-y-1">
					<CardTitle class="flex items-center gap-2">
						<Users class="size-4 text-muted-foreground" aria-hidden="true" />
						Połączone konta
						<Badge variant="secondary">{linkedMembers.length}</Badge>
					</CardTitle>
					<CardDescription>
						Lista użytkowników Discord powiązanych z kontem League of Legends.
					</CardDescription>
				</div>

				<Button size="sm" disabled={refreshingMembers} onclick={handleRefreshMembers}>
					<RefreshCw class={refreshingMembers ? 'animate-spin' : undefined} aria-hidden="true" />
					Odśwież listę
				</Button>
			</CardHeader>
			<CardContent class="space-y-3">
				<SearchInput
					bind:value={linkedSearch}
					placeholder="Szukaj po nicku Discord lub LoL…"
					class="max-w-sm"
				/>

				{#if linkedMembers.length === 0}
					<p class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
						Brak połączonych kont spełniających kryteria.
					</p>
				{:else}
					<div class="overflow-x-auto rounded-lg border">
						<table class="w-full border-collapse text-sm">
							<thead>
								<tr class="border-b bg-muted/30">
									<th class="px-3 py-2 text-left">
										<SortableHeader
											field="nick"
											label="Discord"
											sortField={linkedSort.field}
											sortDirection={linkedSort.direction}
											onSort={(field) => (linkedSort = nextSort(linkedSort, field, 'asc'))}
										/>
									</th>
									<th class="px-3 py-2 text-left">
										<SortableHeader
											field="lol"
											label="League of Legends"
											sortField={linkedSort.field}
											sortDirection={linkedSort.direction}
											onSort={(field) => (linkedSort = nextSort(linkedSort, field, 'asc'))}
										/>
									</th>
								</tr>
							</thead>
							<tbody class="divide-y">
								{#each linkedMembers as row (row.member.id)}
									<tr class="transition-colors hover:bg-muted/20">
										<td class="px-3 py-2">
											<PlayerIdentity
												player={{
													key: row.member.puuid ?? row.member.id,
													discordId: row.member.id,
													discordNick: row.member.nick,
													discordAvatar: row.member.discordAvatar,
													discordAvatarUrl: row.member.avatarUrl,
												}}
												size="sm"
											/>
										</td>
										<td class="px-3 py-2">
											{#if row.player}
												<PlayerIdentity
													player={{
														key: row.player.key,
														name: row.player.name,
														avatar: row.player.avatar,
													}}
													size="sm"
												/>
											{:else}
												<span class="text-xs text-muted-foreground">Nick LoL niedostępny</span>
											{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</CardContent>
		</Card>

		<!-- Baza meczów -->
		<Card>
			<CardHeader class="flex flex-row flex-wrap items-center justify-between gap-3">
				<div class="space-y-1">
					<CardTitle class="flex items-center gap-2">
						<Database class="size-4 text-muted-foreground" aria-hidden="true" />
						Baza meczów
						<Badge variant="secondary">{authState.matches.length}</Badge>
						{#if excludedCount > 0}
							<Badge variant="outline" class="text-muted-foreground">
								Wykluczone: {excludedCount}
							</Badge>
						{/if}
					</CardTitle>
					<CardDescription>
						Wykluczaj mecze (zostają w bazie, ale nie liczą się w historii, rankingu i drużynach) lub usuwaj je trwale.
					</CardDescription>
				</div>

				<Button
					size="sm"
					variant="destructive"
					disabled={!authState.matches.length || deletingAll}
					onclick={handleDeleteAllMatches}
				>
					<Trash2 aria-hidden="true" />
					Usuń wszystkie
				</Button>
			</CardHeader>
			<CardContent class="space-y-3">
				<SearchInput
					bind:value={matchSearch}
					placeholder="Szukaj po ID meczu, dacie lub nazwie squadu…"
					class="max-w-sm"
				/>

				{#if dbStatus.text}
					<p
						role="status"
						class={dbStatus.isError
							? 'text-xs text-destructive'
							: 'text-xs text-emerald-600 dark:text-emerald-400'}
					>
						{dbStatus.text}
					</p>
				{/if}

				{#if filteredMatches.length === 0}
					<p class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
						Brak meczów do wyświetlenia.
					</p>
				{:else}
					<div class="max-h-96 overflow-auto rounded-lg border">
						<table class="w-full border-collapse text-sm">
							<thead class="sticky top-0 bg-card">
								<tr class="border-b bg-muted/30">
									<th class="px-3 py-2 text-left">
										<SortableHeader
											field="date"
											label="Data"
											sortField={matchSort.field}
											sortDirection={matchSort.direction}
											onSort={(field) => (matchSort = nextSort(matchSort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-left">
										<SortableHeader
											field="id"
											label="ID meczu"
											sortField={matchSort.field}
											sortDirection={matchSort.direction}
											onSort={(field) => (matchSort = nextSort(matchSort, field, 'desc'))}
										/>
									</th>
									<th class="px-3 py-2 text-center text-xs font-medium text-muted-foreground">
										Status
									</th>
									<th class="px-3 py-2 text-right text-xs font-medium text-muted-foreground">
										Akcje
									</th>
								</tr>
							</thead>
							<tbody class="divide-y">
								{#each filteredMatches as match (match.id)}
									<tr
										class={`transition-colors hover:bg-muted/20 ${
											match.excluded ? 'bg-muted/25 text-muted-foreground' : ''
										}`}
									>
										<td class="px-3 py-2 text-xs tabular-nums">
											{match.date ? new Date(match.date).toLocaleString('pl-PL') : '—'}
										</td>
										<td class="px-3 py-2 font-mono text-xs tabular-nums">{match.id}</td>
										<td class="px-3 py-2 text-center">
											{#if match.excluded}
												<Badge variant="secondary">Wykluczony</Badge>
											{:else}
												<Badge variant="success">Aktywny</Badge>
											{/if}
										</td>
										<td class="px-3 py-2 text-right">
											<div class="inline-flex items-center gap-1.5">
												<Button
													size="sm"
													disabled={togglingExcludeId === match.id}
													onclick={() => handleToggleExclude(match.id, !match.excluded)}
												>
													{#if match.excluded}
														<Eye aria-hidden="true" />
														Przywróć
													{:else}
														<EyeOff aria-hidden="true" />
														Wyklucz
													{/if}
												</Button>
												<Button
													size="sm"
													disabled={deletingId === match.id}
													onclick={() => handleDeleteMatch(match.id)}
												>
													<Trash2 aria-hidden="true" />
													Usuń
												</Button>
											</div>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</CardContent>
		</Card>
	{/if}

	<!-- Connector -->
	<Card>
		<CardHeader>
			<CardTitle class="flex items-center gap-2">
				<Terminal class="size-4 text-muted-foreground" aria-hidden="true" />
				Connector League of Legends
			</CardTitle>
			<CardDescription>
				Uruchom connector na komputerze z włączonym klientem LoL, wskazując adres tej aplikacji.
			</CardDescription>
		</CardHeader>
		<CardContent>
			<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
				<code class="flex-1 overflow-x-auto rounded-md border bg-muted/50 px-3 py-2 font-mono text-xs">
					{connectorCommand}
				</code>
				<Button size="sm" onclick={copyConnectorCommand}>
					{#if copied}
						<Check aria-hidden="true" />
						Skopiowano
					{:else}
						<Copy aria-hidden="true" />
						Kopiuj
					{/if}
				</Button>
			</div>
		</CardContent>
	</Card>
</section>
