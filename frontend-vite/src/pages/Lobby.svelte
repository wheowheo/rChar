<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import { getAuth } from '../lib/stores/auth.svelte';
  import { api } from '../lib/api/client';

  const auth = getAuth();
  let rooms = $state<any[]>([]);
  let matching = $state(false);
  let voiceMatching = $state(false);
  let error = $state('');
  let inviteLink = $state('');
  let copied = $state(false);

  onMount(() => {
    if (!auth.isLoggedIn) { push('/login'); return; }
    loadRooms();
  });

  async function loadRooms() {
    try { rooms = await api.getActiveRooms(); } catch {}
  }

  async function startRandomMatch() {
    matching = true;
    error = '';
    try {
      const res = await api.matchRandom();
      if (res.status === 'matched') push(`/room/${res.roomId}`);
    } catch (err: any) { error = err.message; }
    finally { matching = false; }
  }

  async function startVoiceMatch() {
    voiceMatching = true;
    error = '';
    try {
      const res = await api.matchVoice();
      if (res.status === 'matched') push(`/room/${res.roomId}?mode=voice`);
    } catch (err: any) { error = err.message; }
    finally { voiceMatching = false; }
  }

  async function createMultiRoom() {
    try {
      const room = await api.createRoom({ type: 'MULTI', maxMembers: 4 });
      push(`/room/${room.id}`);
    } catch (err: any) { error = err.message; }
  }

  async function createInvite() {
    try {
      const room = await api.createRoom({ type: 'MULTI', maxMembers: 4 });
      const invite = await api.createInvite(room.id);
      inviteLink = `${window.location.origin}/#/invite/${invite.code}`;
      push(`/room/${room.id}`);
    } catch (err: any) { error = err.message; }
  }

  async function copyLink() {
    await navigator.clipboard.writeText(inviteLink);
    copied = true;
    setTimeout(() => copied = false, 2000);
  }

  function roomTypeLabel(type: string) {
    if (type === 'RANDOM_1V1') return '1:1 영상';
    if (type === 'VOICE_1V1') return '1:1 음성';
    return '그룹';
  }
</script>

<div class="lobby">
  <div class="lobby-content">
    <div class="section-header">
      <h2>모임 시작</h2>
    </div>

    <div class="action-grid">
      <button class="action-card" onclick={startRandomMatch} disabled={matching}>
        <div class="action-icon video">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/></svg>
        </div>
        <span class="action-label">{matching ? '매칭 중...' : '1:1 화상 매칭'}</span>
        <span class="action-desc">랜덤 상대와 영상통화</span>
      </button>

      <button class="action-card" onclick={startVoiceMatch} disabled={voiceMatching}>
        <div class="action-icon voice">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1 1.93c-3.94-.49-7-3.85-7-7.93h2c0 3.31 2.69 6 6 6s6-2.69 6-6h2c0 4.08-3.06 7.44-7 7.93V19h3v2H9v-2h3v-3.07z"/></svg>
        </div>
        <span class="action-label">{voiceMatching ? '매칭 중...' : '1:1 보이스 매칭'}</span>
        <span class="action-desc">랜덤 상대와 음성통화</span>
      </button>

      <button class="action-card" onclick={createMultiRoom}>
        <div class="action-icon group">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05C16.19 13.89 17 15.02 17 16.5V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>
        </div>
        <span class="action-label">방 만들기</span>
        <span class="action-desc">최대 4명 그룹 통화</span>
      </button>

      <button class="action-card" onclick={createInvite}>
        <div class="action-icon invite">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/></svg>
        </div>
        <span class="action-label">초대 링크</span>
        <span class="action-desc">링크로 친구 초대</span>
      </button>
    </div>

    {#if inviteLink}
      <div class="invite-banner">
        <div class="invite-info">
          <span class="invite-title">초대 링크 생성됨</span>
          <span class="invite-expiry">1시간 후 만료</span>
        </div>
        <div class="invite-url">
          <code>{inviteLink}</code>
          <button class="copy-btn" onclick={copyLink}>{copied ? '복사됨' : '복사'}</button>
        </div>
      </div>
    {/if}

    {#if error}
      <div class="error-bar">{error}</div>
    {/if}

    <div class="section-header" style="margin-top: 24px;">
      <h2>활성 방</h2>
      <button class="refresh-btn" onclick={loadRooms}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M13.65 2.35A8 8 0 1 0 16 8h-2A6 6 0 1 1 8 2a5.93 5.93 0 0 1 4.24 1.76L10 6h6V0l-2.35 2.35z" transform="scale(0.85) translate(1.2,1.2)"/></svg>
      </button>
    </div>

    {#if rooms.length === 0}
      <div class="empty-state">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="var(--teams-text-disabled)"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>
        <p>현재 활성 방이 없습니다</p>
      </div>
    {:else}
      <div class="room-list">
        {#each rooms as room}
          <div class="room-row">
            <div class="room-badge" class:multi={room.type === 'MULTI'}>{roomTypeLabel(room.type)}</div>
            <div class="room-meta">
              <span class="room-members">{room.members.length}/{room.maxMembers}명</span>
              <div class="members-bar">
                <div class="members-fill" style="width: {(room.members.length / room.maxMembers) * 100}%"></div>
              </div>
            </div>
            <button class="join-btn" onclick={() => push(`/room/${room.id}`)} disabled={room.members.length >= room.maxMembers}>
              {room.members.length >= room.maxMembers ? '만석' : '참여'}
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .lobby {
    max-width: 720px;
    margin: 0 auto;
    padding: 24px;
  }

  .section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
  }

  h2 {
    font-size: 16px;
    font-weight: 600;
    color: var(--teams-text);
  }

  .refresh-btn {
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: none;
    border: none;
    border-radius: var(--teams-radius);
    color: var(--teams-text-secondary);
    cursor: pointer;
  }

  .refresh-btn:hover { background: var(--teams-surface-hover); }

  .action-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
    margin-bottom: 16px;
  }

  .action-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 20px 12px;
    background: var(--teams-surface);
    border: 1px solid var(--teams-border-subtle);
    border-radius: var(--teams-radius-lg);
    cursor: pointer;
    font-family: inherit;
    transition: background 0.1s, border-color 0.1s;
    text-align: center;
  }

  .action-card:hover:not(:disabled) {
    background: var(--teams-surface-hover);
    border-color: var(--teams-border);
  }

  .action-card:disabled { opacity: 0.5; cursor: default; }

  .action-icon {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .action-icon.video { background: rgba(98, 100, 167, 0.2); color: var(--teams-brand); }
  .action-icon.voice { background: rgba(127, 186, 122, 0.2); color: var(--teams-success); }
  .action-icon.group { background: rgba(242, 198, 97, 0.2); color: var(--teams-warning); }
  .action-icon.invite { background: rgba(98, 100, 167, 0.2); color: var(--teams-brand); }

  .action-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--teams-text);
  }

  .action-desc {
    font-size: 11px;
    color: var(--teams-text-disabled);
  }

  .invite-banner {
    background: var(--teams-surface);
    border: 1px solid var(--teams-brand);
    border-radius: var(--teams-radius-lg);
    padding: 12px 16px;
    margin-bottom: 16px;
  }

  .invite-info {
    display: flex;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .invite-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--teams-text);
  }

  .invite-expiry {
    font-size: 11px;
    color: var(--teams-text-disabled);
  }

  .invite-url {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .invite-url code {
    flex: 1;
    font-size: 12px;
    color: var(--teams-brand);
    background: var(--teams-bg);
    padding: 6px 10px;
    border-radius: var(--teams-radius);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .copy-btn {
    padding: 4px 12px;
    background: var(--teams-brand);
    color: white;
    border: none;
    border-radius: var(--teams-radius);
    font-size: 12px;
    font-weight: 600;
    font-family: inherit;
    cursor: pointer;
    flex-shrink: 0;
  }

  .copy-btn:hover { background: var(--teams-brand-hover); }

  .error-bar {
    background: rgba(196, 49, 75, 0.12);
    border: 1px solid var(--teams-danger);
    border-radius: var(--teams-radius);
    padding: 8px 12px;
    font-size: 12px;
    color: var(--teams-danger);
    margin-bottom: 16px;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 48px;
    color: var(--teams-text-disabled);
    font-size: 13px;
  }

  .room-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .room-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    background: var(--teams-surface);
    border: 1px solid var(--teams-border-subtle);
    border-radius: var(--teams-radius);
    transition: background 0.1s;
  }

  .room-row:hover { background: var(--teams-surface-hover); }

  .room-badge {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 10px;
    background: var(--teams-brand-bg);
    color: var(--teams-brand);
    flex-shrink: 0;
  }

  .room-badge.multi {
    background: rgba(242, 198, 97, 0.15);
    color: var(--teams-warning);
  }

  .room-meta {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .room-members {
    font-size: 13px;
    color: var(--teams-text-secondary);
    flex-shrink: 0;
    min-width: 40px;
  }

  .members-bar {
    flex: 1;
    height: 4px;
    background: var(--teams-border-subtle);
    border-radius: 2px;
    max-width: 120px;
  }

  .members-fill {
    height: 100%;
    background: var(--teams-brand);
    border-radius: 2px;
    transition: width 0.2s;
  }

  .join-btn {
    padding: 4px 16px;
    background: var(--teams-brand);
    color: white;
    border: none;
    border-radius: var(--teams-radius);
    font-size: 12px;
    font-weight: 600;
    font-family: inherit;
    cursor: pointer;
    flex-shrink: 0;
  }

  .join-btn:hover:not(:disabled) { background: var(--teams-brand-hover); }
  .join-btn:disabled { background: var(--teams-surface-hover); color: var(--teams-text-disabled); cursor: default; }
</style>
