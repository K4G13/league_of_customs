<script>
  import { app, importMatch, importRecentMatches, saveSquad, showPlayerStatistics } from "$lib/app-state.svelte.js";
  import History from "$lib/components/matches/History.svelte";
</script>

<History
  matches={app.matches}
  members={app.members}
  version={app.version}
  champions={app.champions}
  runes={app.runes}
  busy={app.busy}
  readOnly={app.previewMode !== "actual"}
  status={app.historyStatus}
  onSync={importRecentMatches}
  onAdd={importMatch}
  onSaveSquad={saveSquad}
  onSelectPlayer={showPlayerStatistics}
/>
