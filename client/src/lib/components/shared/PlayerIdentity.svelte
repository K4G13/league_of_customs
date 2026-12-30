<script>
  import { app } from "$lib/app-state.svelte.js";

  let {
    player,
    members = [],
    version = "",
    onSelect = null,
  } = $props();

  const linkedUser = $derived(
    player.discordNick
      ? player
      : members.find(
          (member) => member.puuid && member.puuid === player.key,
        ),
  );
  const leagueName = $derived(
    player.gameName ||
      player.lolNick ||
      player.name ||
      (linkedUser?.puuid ? "Nick LoL niedostępny" : "?"),
  );
  const discordUser = $derived(
    player.discordNick ? player : linkedUser,
  );
  const hasDiscordIdentity = $derived(
    Boolean(discordUser?.id || discordUser?.nick || discordUser?.discordNick),
  );
  const hasLeagueIdentity = $derived(
    Boolean(
      player.gameName ||
        player.lolNick ||
        player.puuid ||
        linkedUser?.puuid ||
        (player.name && !player.discordNick),
    ),
  );
  const showDiscordAccount = $derived(
    hasDiscordIdentity &&
      (app.playerDisplayMode !== "league" || !hasLeagueIdentity),
  );
  const showLeagueAccount = $derived(
    hasLeagueIdentity &&
      (app.playerDisplayMode !== "discord" || !hasDiscordIdentity),
  );

  function discordAvatarUrl(member) {
    if (member.discordAvatar) {
      const extension = member.discordAvatar.startsWith("a_") ? "gif" : "png";
      return `https://cdn.discordapp.com/avatars/${member.id}/${member.discordAvatar}.${extension}?size=64`;
    }

    const defaultAvatar = (BigInt(member.id) >> 22n) % 6n;
    return `https://cdn.discordapp.com/embed/avatars/${defaultAvatar}.png`;
  }
</script>

{#snippet identity()}
  <span class="player-identity">
    {#if showDiscordAccount}
      <span class="player-line">
        <img class="avatar discord-avatar" src={discordAvatarUrl(discordUser)} alt="" />
        <span>{discordUser.nick || discordUser.discordNick || "Użytkownik Discord"}</span>
      </span>
    {/if}

    {#if showLeagueAccount}
      <span class="player-line">
        {#if player.avatar != null && version}
          <img
            class="avatar league-avatar"
            src={`https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${player.avatar}.png`}
            alt=""
          />
        {:else}
          <span class="avatar avatar-fallback">{leagueName.charAt(0)}</span>
        {/if}
        <span>{leagueName}</span>
      </span>
    {/if}
  </span>
{/snippet}

{#if onSelect}
  <button class="player-link" onclick={() => onSelect(player.key)}>
    {@render identity()}
  </button>
{:else}
  {@render identity()}
{/if}

<style>
  .player-identity {
    display: inline-flex;
    flex-direction: column;
    gap: 2px;
    max-width: 100%;
    vertical-align: middle;
  }

  .player-line {
    display: flex;
    align-items: center;
    min-height: 28px;
    min-width: 0;
    max-width: 100%;
    gap: 6px;
  }

  .player-line > span:last-child {
    flex: 1 1 auto;
    overflow: hidden;
    max-width: 190px;
    min-width: 0;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .avatar {
    width: 28px;
    height: 28px;
    flex: none;
    border: 1px solid #000;
    border-radius: 50%;
    padding: 1px;
    object-fit: cover;
  }

  .avatar-fallback {
    display: inline-grid;
    place-items: center;
  }

  .player-link {
    display: inline-flex;
    align-items: center;
    max-width: 100%;
    border: 0;
    padding: 0;
    background: transparent;
    color: inherit;
    box-shadow: none;
    text-align: left;
    cursor: pointer;
  }
</style>
