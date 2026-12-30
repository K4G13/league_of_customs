<script>
  import {
    app,
    deleteAllMatches,
    deleteMatch,
    refreshMembers,
    saveDiscordConfig,
    saveLinkedAccount,
    setPlayerDisplayMode,
    unlinkAccounts,
    getViewUser,
  } from "$lib/app-state.svelte.js";
  import Settings from "$lib/components/settings/Settings.svelte";

  const viewUser = $derived(getViewUser());
</script>

<Settings
  me={viewUser}
  matches={app.matches}
  members={app.members}
  version={app.version}
  readOnly={app.previewMode !== "actual"}
  memberError={app.memberError}
  preferenceError={app.preferencesError}
  playerDisplayMode={app.playerDisplayMode}
  onSaveLink={saveLinkedAccount}
  onSetPlayerDisplayMode={setPlayerDisplayMode}
  onSaveConfig={saveDiscordConfig}
  onUnlink={unlinkAccounts}
  onDeleteMatch={deleteMatch}
  onDeleteAll={deleteAllMatches}
  onRefreshMembers={refreshMembers}
/>
