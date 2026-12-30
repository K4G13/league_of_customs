<script>
  import { onMount } from "svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import AppHeader from "$lib/components/layout/AppHeader.svelte";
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

<AppHeader />

<main class="page-shell">
  {#if isPreview}
    <p class="preview-notice" role="status">
      Podgląd tylko do odczytu — dane ani sesja administratora nie zostaną zmienione.
    </p>
  {/if}

  {#if app.loading}
    <p role="status">Ładowanie aplikacji…</p>
  {:else if app.loadError}
    <p class="error" role="alert">{app.loadError}</p>
    <Button onclick={loadApplication}>Spróbuj ponownie</Button>
  {:else}
    {@render children()}
  {/if}
</main>
