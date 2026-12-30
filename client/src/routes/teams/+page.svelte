<script>
  import { app } from "$lib/app-state.svelte.js";
  import Teams from "$lib/components/teams/Teams.svelte";
</script>

<Teams
  matches={app.matches}
  members={app.members}
  version={app.version}
  memberError={app.memberError}
/>
