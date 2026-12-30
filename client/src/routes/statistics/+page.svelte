<script>
  import { app, showPlayerStatistics } from "$lib/app-state.svelte.js";
  import Statistics from "$lib/components/statistics/Statistics.svelte";
</script>

<Statistics
  matches={app.matches}
  members={app.members}
  version={app.version}
  champions={app.champions}
  runes={app.runes}
  selectedPlayerKey={app.selectedPlayerKey}
  onSelectPlayer={showPlayerStatistics}
/>
