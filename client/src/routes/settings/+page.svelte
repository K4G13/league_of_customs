<script lang="ts">
	import {
		Check,
		CheckCircle2,
		Copy,
		Database,
		Eye,
		EyeOff,
		Link2,
		Moon,
		RefreshCw,
		Save,
		Shield,
		Sun,
		Terminal,
		Trash2,
		Unlink,
		Users,
	} from '@lucide/svelte';
	import { requestJson } from '#lib/api.js';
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
		unlinkMemberAccount,
	} from '#lib/auth.svelte.js';
	import { championState } from '#lib/champions.svelte.js';
	import { collectUniquePlayers } from '#lib/players.js';
	import { groupSessions } from '#lib/sessions.js';
	import { preferencesState, setPlayerDisplayMode } from '#lib/preferences.svelte.js';
	import PlayerIdentity from '#lib/components/shared/PlayerIdentity.svelte';
	import SearchInput from '#lib/components/shared/SearchInput.svelte';
	import SearchableSelect, {
		type SelectOption,
	} from '#lib/components/shared/SearchableSelect.svelte';
	import SortableHeader from '#lib/components/shared/SortableHeader.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle,
	} from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { nextSort, sortRows, type SortState } from '#lib/sorting.js';
	import type { MatchSummary, PlayerDisplayMode } from '#lib/types.js';
	import { themeState, toggleTheme } from '#lib/theme.svelte.js';

	type LinkedSortField = 'nick' | 'lol';
	type MatchSortField = 'date' | 'id';

	let selectedPuuid = $state('');
	let guildId = $state('');
	let roleName = $state('');
	let adminTab = $state('configuration');

	const isDark = $derived(themeState.current === 'dark');

	let linkStatus = $state({ text: '', isError: false });
	let linkedAccountStatus = $state({ text: '', isError: false });
	let displayStatus = $state({ text: '', isError: false });
	let adminStatus = $state({ text: '', isError: false });
	let seriesAdminStatus = $state({ text: '', isError: false });
	let dbStatus = $state({ text: '', isError: false });
	let copied = $state(false);

	let savingLink = $state(false);
	let savingConfig = $state(false);
	let unlinkingAll = $state(false);
	let unlinkingMemberId = $state<string | null>(null);
	let refreshingMembers = $state(false);
	let deletingId = $state<string | null>(null);
	let togglingExcludeId = $state<string | null>(null);
	let deletingAll = $state(false);
	let savingSeries = $state(false);

	let linkedSearch = $state('');
	let matchSearch = $state('');
	let editingSeriesId = $state('');
	let seriesNameDraft = $state('');
	let selectedMatchIds = $state<string[]>([]);
	let seriesMoveTargetId = $state('automatic');
	let splitBeforeMatchId = $state('');
	let newSeriesName = $state('');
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
	const adminSeries = $derived(groupSessions(activeMatches));
	const selectedAdminSeries = $derived(
		adminSeries.find((series) => series.key === editingSeriesId) ?? adminSeries[0] ?? null,
	);
	const selectedAdminMatches = $derived(
		(selectedAdminSeries?.squads.flatMap((squad) => squad.matches) ?? []).sort(
			(a, b) => (a.date ?? 0) - (b.date ?? 0),
		),
	);
	const excludedCount = $derived(authState.matches.length - activeMatches.length);
	const players = $derived(collectUniquePlayers(activeMatches));
	const currentMember = $derived(getCurrentMember());
	const linkedPlayer = $derived(
		players.find((player) => player.key === authState.user.puuid) ?? null,
	);
	const hasUnsavedLink = $derived(selectedPuuid !== (authState.user.puuid ?? ''));

	$effect(() => {
		const series = selectedAdminSeries;
		if (!series) {
			editingSeriesId = '';
			seriesNameDraft = '';
			selectedMatchIds = [];
			splitBeforeMatchId = '';
			return;
		}
		if (editingSeriesId !== series.key) {
			editingSeriesId = series.key;
			selectedMatchIds = [];
			seriesMoveTargetId = 'automatic';
			splitBeforeMatchId = selectedAdminMatches[0]?.id ?? '';
		}
		seriesNameDraft = series.name ?? '';
	});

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
			label: 'Discord + League of Legends',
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
			? `connector.exe ${window.location.origin}`
			: 'connector.exe http://localhost:3000',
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

	async function handleUnlinkMember(memberId: string, nick: string) {
		if (!window.confirm(`Odłączyć konto League of Legends użytkownika ${nick}?`)) return;
		unlinkingMemberId = memberId;
		linkedAccountStatus = { text: '', isError: false };
		try {
			await unlinkMemberAccount(memberId);
			linkedAccountStatus = { text: `Odłączono konto użytkownika ${nick}.`, isError: false };
		} catch (error) {
			linkedAccountStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się odłączyć konta.',
				isError: true,
			};
		} finally {
			unlinkingMemberId = null;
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

	async function submitSeriesAction(
		body: Record<string, unknown>,
		successMessage: string,
	) {
		savingSeries = true;
		seriesAdminStatus = { text: '', isError: false };
		try {
			const result = await requestJson<{
				config: { currentSeriesId: string | null };
				matches: MatchSummary[];
			}>('/api/series', body);
			authState.matches = result.matches;
			authState.currentSeriesId = result.config.currentSeriesId;
			selectedMatchIds = [];
			seriesAdminStatus = { text: successMessage, isError: false };
		} catch (error) {
			seriesAdminStatus = {
				text: error instanceof Error ? error.message : 'Nie udało się zapisać zmian serii.',
				isError: true,
			};
		} finally {
			savingSeries = false;
		}
	}

	async function handleSetCurrentSeries(seriesId: string | null) {
		await submitSeriesAction(
			{ action: 'set-current', seriesId },
			seriesId ? 'Ustawiono aktualną serię.' : 'Przywrócono automatyczny wybór najnowszej serii.',
		);
	}

	async function handleRenameSeries() {
		if (!selectedAdminSeries) return;
		await submitSeriesAction(
			{
				action: 'rename',
				seriesId: selectedAdminSeries.key,
				name: seriesNameDraft,
			},
			'Zapisano nazwę serii.',
		);
	}

	async function handleMoveSeriesMatches() {
		if (selectedMatchIds.length === 0) return;
		await submitSeriesAction(
			{
				action: 'move-matches',
				matchIds: selectedMatchIds,
				targetSeriesId:
					seriesMoveTargetId === 'automatic' ? null : seriesMoveTargetId,
			},
			'Zaktualizowano przypisanie meczów do serii.',
		);
	}

	async function handleSplitSeries() {
		if (!selectedAdminSeries || !splitBeforeMatchId) return;
		await submitSeriesAction(
			{
				action: 'split',
				seriesId: selectedAdminSeries.key,
				beforeMatchId: splitBeforeMatchId,
				name: newSeriesName,
			},
			'Wymuszono nową serię od wybranego meczu.',
		);
		newSeriesName = '';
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
		<h1 class="text-4xl font-semibold tracking-tight poppins">Ustawienia</h1>
	</div>

	<!-- Wyświetlanie graczy + theme -->
	<Card>
		<CardContent class="flex flex-col gap-4 sm:flex-row">
			<div class="flex-1 space-y-1.5 sm:max-w-md">
				<label for="display-mode-select" class="block text-xs font-medium text-muted-foreground">
					Tryb wyświetlania graczy
				</label>
				<SearchableSelect
					id="display-mode-select"
					ariaLabel="Tryb wyświetlania"
					searchable={false}
					options={displayModeOptions}
					value={preferencesState.playerDisplayMode}
					onSelect={(val) => handleDisplayModeChange(val as PlayerDisplayMode)}
				/>
			</div>

			<div class="flex-1 space-y-1.5 sm:max-w-md">
				<label for="theme-mode" class="block text-xs font-medium text-muted-foreground">
					Motyw
				</label>
				<Button
					id="theme-mode"
					variant="outline"
					class="h-9 w-full justify-start"
					aria-label={isDark ? 'Włącz jasny motyw' : 'Włącz ciemny motyw'}
					onclick={toggleTheme}
				>
					{#if isDark}
						<Sun aria-hidden="true" /> Włącz jasny motyw
					{:else}
						<Moon aria-hidden="true" /> Włącz ciemny motyw
					{/if}
				</Button>
			</div>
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
		<Tabs.Root bind:value={adminTab} class="flex-col items-stretch space-y-4">
			<Tabs.List class="grid h-auto w-full max-w-4xl grid-cols-2 gap-1 rounded-xl border bg-muted/50 p-1 sm:grid-cols-4">
				<Tabs.Trigger
					value="configuration"
					class="min-h-10 rounded-lg px-2 py-2 text-xs data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm sm:px-3 sm:text-sm"
				>
					<Shield aria-hidden="true" />
					Serwer
				</Tabs.Trigger>
				<Tabs.Trigger
					value="series"
					class="min-h-10 rounded-lg px-2 py-2 text-xs data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm sm:px-3 sm:text-sm"
				>
					Serie
				</Tabs.Trigger>
				<Tabs.Trigger
					value="accounts"
					class="min-h-10 rounded-lg px-2 py-2 text-xs data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm sm:px-3 sm:text-sm"
				>
					<Users aria-hidden="true" />
					Konta
				</Tabs.Trigger>
				<Tabs.Trigger
					value="matches"
					class="min-h-10 rounded-lg px-2 py-2 text-xs data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm sm:px-3 sm:text-sm"
				>
					<Database aria-hidden="true" />
					Mecze
				</Tabs.Trigger>
			</Tabs.List>
			<Tabs.Content value="configuration" class="space-y-4">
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

			</Tabs.Content>
			<Tabs.Content value="series" class="space-y-4">
		<Card>
			<CardHeader>
				<CardTitle class="flex items-center gap-2">
					<Database class="size-4 text-muted-foreground" aria-hidden="true" />
					Zarządzanie seriami
				</CardTitle>
				<CardDescription>
					Ustaw aktualną serię, popraw jej nazwę i mecze albo wymuś podział przed wskazanym meczem.
				</CardDescription>
			</CardHeader>
			<CardContent class="space-y-5">
				{#if adminSeries.length === 0}
					<p class="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
						Brak meczów, z których można utworzyć serie.
					</p>
				{:else if selectedAdminSeries}
					<div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
						<label class="grid gap-1.5 text-xs font-medium text-muted-foreground">
							Seria do edycji
							<select
								bind:value={editingSeriesId}
								class="h-9 rounded-md border bg-background px-3 text-sm text-foreground"
								disabled={savingSeries}
							>
								{#each adminSeries as series (series.key)}
									<option value={series.key}>
										{series.name || new Date(series.date).toLocaleDateString('pl-PL')} · {series.matchCount} g.
									</option>
								{/each}
							</select>
						</label>
						<div class="flex flex-wrap items-end gap-2">
							<Button
								size="sm"
								disabled={savingSeries || authState.currentSeriesId === selectedAdminSeries.key}
								onclick={() => void handleSetCurrentSeries(selectedAdminSeries.key)}
							>
								Ustaw jako aktualną
							</Button>
							<Button
								size="sm"
								variant="outline"
								disabled={savingSeries || !authState.currentSeriesId}
								onclick={() => void handleSetCurrentSeries(null)}
							>
								Automatycznie
							</Button>
						</div>
					</div>

					<div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
						<label for="series-name" class="sr-only">Nazwa serii</label>
						<Input id="series-name" bind:value={seriesNameDraft} maxlength={60} placeholder="Nazwa serii" />
						<Button size="sm" variant="outline" disabled={savingSeries} onclick={() => void handleRenameSeries()}>
							<Save aria-hidden="true" />
							Zapisz nazwę
						</Button>
					</div>

					<div class="space-y-2">
						<p class="text-sm font-medium">Przypisanie meczów</p>
						<p class="text-xs text-muted-foreground">
							Zaznacz mecze z tej serii i przenieś je do innej serii albo przywróć automatyczne grupowanie.
						</p>
						<div class="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
							{#each selectedAdminMatches as match (match.id)}
								<label class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-muted/40">
									<input
										type="checkbox"
										value={match.id}
										bind:group={selectedMatchIds}
										disabled={savingSeries}
									/>
									<span class="truncate">
										{match.date
											? new Date(match.date).toLocaleString('pl-PL', {
													day: '2-digit',
													month: '2-digit',
													year: 'numeric',
													hour: '2-digit',
													minute: '2-digit',
												})
											: 'Brak daty'}
										· {match.squad || match.id}
									</span>
								</label>
							{/each}
						</div>
						<div class="flex flex-wrap items-end gap-2">
							<label class="grid min-w-56 flex-1 gap-1.5 text-xs font-medium text-muted-foreground">
								Seria docelowa
								<select
									bind:value={seriesMoveTargetId}
									class="h-9 rounded-md border bg-background px-3 text-sm text-foreground"
									disabled={savingSeries}
								>
									<option value="automatic">Automatyczne grupowanie</option>
									{#each adminSeries.filter((series) => series.key !== selectedAdminSeries.key) as series (series.key)}
										<option value={series.key}>
											{series.name || new Date(series.date).toLocaleDateString('pl-PL')}
										</option>
									{/each}
								</select>
							</label>
							<Button
								size="sm"
								variant="outline"
								disabled={savingSeries || selectedMatchIds.length === 0}
								onclick={() => void handleMoveSeriesMatches()}
							>
								Przenieś zaznaczone mecze
							</Button>
						</div>
					</div>

					<div class="grid gap-2 border-t pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
						<label class="grid gap-1.5 text-xs font-medium text-muted-foreground">
							Nowa seria od meczu
							<select
								bind:value={splitBeforeMatchId}
								class="h-9 rounded-md border bg-background px-3 text-sm text-foreground"
								disabled={savingSeries}
							>
								{#each selectedAdminMatches as match (match.id)}
									<option value={match.id}>
										{match.date
											? new Date(match.date).toLocaleString('pl-PL', {
													day: '2-digit',
													month: '2-digit',
													year: 'numeric',
													hour: '2-digit',
													minute: '2-digit',
												})
											: match.id}
									</option>
								{/each}
							</select>
						</label>
						<label class="grid gap-1.5 text-xs font-medium text-muted-foreground">
							Nazwa nowej serii (opcjonalnie)
							<Input bind:value={newSeriesName} maxlength={60} placeholder="np. Finał" />
						</label>
						<Button
							size="sm"
							variant="outline"
							disabled={savingSeries || !splitBeforeMatchId}
							onclick={() => void handleSplitSeries()}
						>
							Wymuś nową serię
						</Button>
					</div>
				{/if}

				{#if seriesAdminStatus.text}
					<p
						role={seriesAdminStatus.isError ? 'alert' : 'status'}
						class={seriesAdminStatus.isError
							? 'text-xs text-destructive'
							: 'text-xs text-emerald-600 dark:text-emerald-400'}
					>
						{seriesAdminStatus.text}
					</p>
				{/if}
			</CardContent>
		</Card>

			</Tabs.Content>
			<Tabs.Content value="accounts" class="space-y-4">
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
				{#if linkedAccountStatus.text}
					<p
						role={linkedAccountStatus.isError ? 'alert' : 'status'}
						class={linkedAccountStatus.isError
							? 'text-xs text-destructive'
							: 'text-xs text-emerald-600 dark:text-emerald-400'}
					>
						{linkedAccountStatus.text}
					</p>
				{/if}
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
									<th class="px-3 py-2 text-right text-xs font-medium text-muted-foreground">
										Akcje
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
										<td class="px-3 py-2 text-right">
											<Button
												size="sm"
												variant="outline"
												disabled={unlinkingMemberId === row.member.id}
												onclick={() => void handleUnlinkMember(row.member.id, row.member.nick)}
											>
												<Unlink aria-hidden="true" />
												Odłącz
											</Button>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</CardContent>
		</Card>

			</Tabs.Content>
			<Tabs.Content value="matches" class="space-y-4">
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
			</Tabs.Content>
		</Tabs.Root>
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
