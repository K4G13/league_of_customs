<script>
  import { page } from "$app/state";
  import {
    BarChart3,
    History as HistoryIcon,
    Moon,
    Settings,
    Sun,
    Users,
  } from "@lucide/svelte";
  import { Badge } from "$lib/components/ui/badge/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import DiscordIcon from "$lib/components/shared/DiscordIcon.svelte";
  import { rankPlayers } from "$lib/data/game-data.js";
  import { app, getViewUser, setTheme } from "$lib/app-state.svelte.js";

  const currentPath = $derived(page.url.pathname);
  const isPreview = $derived(app.previewMode !== "actual");
  const viewUser = $derived(getViewUser());
  const linkedLeaguePlayer = $derived(
    rankPlayers(app.matches).find((player) => player.key === viewUser.puuid),
  );

  function toggleTheme() {
    try {
      setTheme(app.theme === "dark" ? "light" : "dark");
    } catch (error) {
      app.preferencesError = error.message;
    }
  }
</script>

<header class="site-header">
  <nav class="top-nav" aria-label="Główna nawigacja">
    <a class="brand" href="/" aria-label="Customy 5v5 — strona główna">
      <span>Customy 5v5</span>
    </a>

    <Button
      variant={currentPath === "/" ? "default" : "ghost"}
      href="/"
      class="nav-link button-with-icon rounded-none border border-transparent bg-white px-3 py-2 text-sm font-semibold tracking-wide text-[#444] shadow-none hover:bg-[#f2f2f2]"
      aria-current={currentPath === "/" ? "page" : undefined}
    >
      <HistoryIcon size={16} strokeWidth={1.8} aria-hidden="true" />
      Historia
    </Button>
    <Button
      variant={currentPath === "/statistics" ? "default" : "ghost"}
      href="/statistics"
      class="nav-link button-with-icon rounded-none border border-transparent bg-white px-3 py-2 text-sm font-semibold tracking-wide text-[#444] shadow-none hover:bg-[#f2f2f2]"
      aria-current={currentPath === "/statistics" ? "page" : undefined}
    >
      <BarChart3 size={16} strokeWidth={1.8} aria-hidden="true" />
      Statystyki
    </Button>
    <Button
      variant={currentPath === "/teams" ? "default" : "ghost"}
      href="/teams"
      class="nav-link button-with-icon rounded-none border border-transparent bg-white px-3 py-2 text-sm font-semibold tracking-wide text-[#444] shadow-none hover:bg-[#f2f2f2]"
      aria-current={currentPath === "/teams" ? "page" : undefined}
    >
      <Users size={16} strokeWidth={1.8} aria-hidden="true" />
      Drużyny
    </Button>
    <Button
      variant={currentPath === "/settings" ? "default" : "ghost"}
      href="/settings"
      class="nav-link button-with-icon rounded-none border border-transparent bg-white px-3 py-2 text-sm font-semibold tracking-wide text-[#444] shadow-none hover:bg-[#f2f2f2]"
      aria-current={currentPath === "/settings" ? "page" : undefined}
    >
      <Settings size={16} strokeWidth={1.8} aria-hidden="true" />
      Ustawienia
    </Button>
    <Button
      variant="ghost"
      class="nav-link button-with-icon theme-toggle rounded-none border border-transparent bg-white px-3 py-2 text-sm font-semibold tracking-wide text-[#444] shadow-none hover:bg-[#f2f2f2]"
      aria-label={app.theme === "dark" ? "Włącz jasny motyw" : "Włącz ciemny motyw"}
      title={app.theme === "dark" ? "Włącz jasny motyw" : "Włącz ciemny motyw"}
      onclick={toggleTheme}
    >
      {#if app.theme === "dark"}
        <Sun size={16} aria-hidden="true" />
        Jasny motyw
      {:else}
        <Moon size={16} aria-hidden="true" />
        Ciemny motyw
      {/if}
    </Button>

    <span class="user-actions">
      {#if viewUser.id}
        {#if isPreview}
          <span class="auth-action preview-auth">
            <DiscordIcon />
            Wyloguj z Discorda
          </span>
        {:else}
          <a class="auth-action" href="/auth/logout">
            <DiscordIcon />
            Wyloguj z Discorda
          </a>
        {/if}

        {#if viewUser.puuid}
          <Badge
            variant="outline"
            class="league-account"
            href="/settings"
            title="Konto League of Legends połączone — otwórz ustawienia"
          >
            {#if linkedLeaguePlayer?.avatar != null && app.version}
              <img
                src={`https://ddragon.leagueoflegends.com/cdn/${app.version}/img/profileicon/${linkedLeaguePlayer.avatar}.png`}
                alt=""
              />
            {:else}
              <span class="league-icon" aria-hidden="true">LoL</span>
            {/if}
            <span>{linkedLeaguePlayer?.name || "Połączone konto LoL"}</span>
          </Badge>
        {/if}
      {:else if isPreview}
        <span class="auth-action preview-auth">
          <DiscordIcon />
          Zaloguj przez Discorda
        </span>
      {:else}
        <a class="auth-action" href="/auth/login">
          <DiscordIcon />
          Zaloguj przez Discorda
        </a>
      {/if}
    </span>
  </nav>

  {#if app.currentUser.admin}
    <div class="preview-toolbar" role="group" aria-label="Podglądy administratora">
      <label for="admin-preview-mode">Podgląd administratora:</label>
      <select
        id="admin-preview-mode"
        class="preview-select"
        bind:value={app.previewMode}
      >
        <option value="actual">Administrator</option>
        <option value="member">Zwykły użytkownik</option>
        <option value="guest">Niezalogowany</option>
      </select>
    </div>
  {/if}

  {#if app.preferencesError}
    <p class="preference-error" role="alert">{app.preferencesError}</p>
  {/if}
</header>
