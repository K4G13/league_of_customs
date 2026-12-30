<script>
  import { onMount } from "svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import AppHeader from "$lib/components/layout/AppHeader.svelte";
  import DiscordIcon from "$lib/components/shared/DiscordIcon.svelte";
  import {
    app,
    loadApplication,
    loadChampionData,
    loadLocalPreferences,
  } from "$lib/app-state.svelte.js";
  import "./layout.css";

  let { children } = $props();
  const isPreview = $derived(app.previewMode !== "actual");

  onMount(() => {
    loadLocalPreferences();
    loadApplication();
    loadChampionData();
  });
</script>

<svelte:head>
  <title>Customy 5v5</title>
  <meta
    name="description"
    content="Historia, statystyki i losowanie drużyn z meczów custom 5v5."
  />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600&family=Spectral:wght@400;600&display=swap"
    rel="stylesheet"
  />
</svelte:head>

{#if !app.loading && !app.loadError && app.currentUser.member}
  <AppHeader />
{/if}

<main class="page-shell">
  {#if app.loading}
    <p role="status">Ładowanie aplikacji…</p>
  {:else if app.loadError}
    <p class="error" role="alert">{app.loadError}</p>
    <Button onclick={loadApplication}>Spróbuj ponownie</Button>
  {:else if !app.currentUser.id}
    <section class="access-screen" aria-labelledby="access-title">
      <h1 id="access-title">Customy 5v5</h1>
      <p>Zaloguj się przez Discorda, aby przejść dalej.</p>
      <a class="access-button" href="/auth/login">
        <DiscordIcon />
        Zaloguj przez Discorda
      </a>
    </section>
  {:else if !app.currentUser.member}
    <section class="access-screen" aria-labelledby="access-title">
      <h1 id="access-title">Brak dostępu</h1>
      {#if app.requiredRole}
        <p>
          Aby uzyskać dostęp, poproś administratora o nadanie Ci roli
          <strong>{app.requiredRole}</strong> na serwerze Discord.
        </p>
      {:else}
        <p>
          Administrator nie skonfigurował jeszcze wymaganej roli Discord.
          Skontaktuj się z administratorem.
        </p>
      {/if}
      <a class="logout-link" href="/auth/logout">Wyloguj z Discorda</a>
    </section>
  {:else}
    {#if isPreview}
      <p class="preview-notice" role="status">
        Podgląd tylko do odczytu — dane ani sesja administratora nie zostaną zmienione.
      </p>
    {/if}
    {@render children()}
  {/if}
</main>

<style>
  .access-screen {
    display: grid;
    justify-items: center;
    gap: 12px;
    max-width: 560px;
    margin: 12vh auto 0;
    padding: 32px;
    border: 1px solid #111;
    text-align: center;
  }

  .access-screen h1,
  .access-screen p {
    margin: 0;
  }

  .access-button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    padding: 9px 18px;
    border: 1px solid #111;
    box-shadow: inset 0 0 0 3px #fff, inset 0 0 0 4px #111;
    text-decoration: none;
  }

  .access-button:hover {
    background: #f2f2f2;
    box-shadow: inset 0 0 0 3px #f2f2f2, inset 0 0 0 4px #111;
  }

  .access-button :global(svg) {
    width: 20px;
    height: 20px;
  }

  .logout-link {
    margin-top: 4px;
  }
</style>
