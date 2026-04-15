<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { getAuth } from '$lib/stores/auth.svelte';
  import { api } from '$lib/api/client';

  const auth = getAuth();
  let rooms = $state<any[]>([]);
  let matching = $state(false);
  let voiceMatching = $state(false);
  let error = $state('');
  let inviteLink = $state('');

  onMount(() => {
    auth.init();
    if (!auth.isLoggedIn) { goto('/login'); return; }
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
      if (res.status === 'matched') {
        goto(`/room/${res.roomId}`);
      }
    } catch (err: any) {
      error = err.message;
    } finally {
      matching = false;
    }
  }

  async function startVoiceMatch() {
    voiceMatching = true;
    error = '';
    try {
      const res = await api.matchVoice();
      if (res.status === 'matched') {
        goto(`/room/${res.roomId}?mode=voice`);
      }
    } catch (err: any) {
      error = err.message;
    } finally {
      voiceMatching = false;
    }
  }

  async function createMultiRoom() {
    try {
      const room = await api.createRoom({ type: 'MULTI', maxMembers: 4 });
      goto(`/room/${room.id}`);
    } catch (err: any) {
      error = err.message;
    }
  }

  async function createInvite() {
    try {
      const room = await api.createRoom({ type: 'MULTI', maxMembers: 4 });
      const invite = await api.createInvite(room.id);
      inviteLink = `${window.location.origin}/invite/${invite.code}`;
      goto(`/room/${room.id}`);
    } catch (err: any) {
      error = err.message;
    }
  }

  function joinRoom(roomId: string) {
    goto(`/room/${roomId}`);
  }
</script>

<div class="lobby">
  <h2>로비</h2>

  <div class="actions">
    <button class="btn primary" onclick={startRandomMatch} disabled={matching}>
      {matching ? '매칭 중...' : '1:1 화상 매칭'}
    </button>
    <button class="btn voice" onclick={startVoiceMatch} disabled={voiceMatching}>
      {voiceMatching ? '매칭 중...' : '1:1 보이스 매칭'}
    </button>
    <button class="btn secondary" onclick={createMultiRoom}>
      방 만들기 (최대 4명)
    </button>
    <button class="btn secondary" onclick={createInvite}>
      초대 링크 생성
    </button>
  </div>

  {#if inviteLink}
    <div class="invite-box">
      <p>초대 링크 (1시간 유효):</p>
      <code>{inviteLink}</code>
    </div>
  {/if}

  {#if error}
    <p class="error">{error}</p>
  {/if}

  <h3>활성 방 목록</h3>
  {#if rooms.length === 0}
    <p class="empty">현재 활성 방이 없습니다</p>
  {:else}
    <div class="room-list">
      {#each rooms as room}
        <div class="room-card">
          <div class="room-info">
            <span class="room-type">{room.type === 'RANDOM_1V1' ? '1:1' : '다인원'}</span>
            <span class="room-members">{room.members.length}/{room.maxMembers}명</span>
            <span class="room-status" class:active={room.status === 'ACTIVE'}>{room.status}</span>
          </div>
          <button onclick={() => joinRoom(room.id)} disabled={room.members.length >= room.maxMembers}>
            참여
          </button>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .lobby { max-width: 600px; margin: 0 auto; }
  h2 { color: #7c3aed; }
  h3 { color: #aaa; margin-top: 2rem; }

  .actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }

  .btn { padding: 0.6rem 1.2rem; border-radius: 6px; border: none; cursor: pointer; font-weight: 600; font-size: 0.95rem; }
  .btn.primary { background: #7c3aed; color: white; }
  .btn.primary:hover { background: #6d28d9; }
  .btn.voice { background: #059669; color: white; }
  .btn.voice:hover { background: #047857; }
  .btn.secondary { background: #1a1a2e; color: #e0e0e0; border: 1px solid #444; }
  .btn.secondary:hover { background: #2a2a3e; }
  .btn:disabled { opacity: 0.6; cursor: not-allowed; }

  .invite-box { background: #1a1a2e; border: 1px solid #444; border-radius: 6px; padding: 1rem; margin-top: 1rem; }
  .invite-box p { margin: 0 0 0.5rem; color: #aaa; font-size: 0.9rem; }
  .invite-box code { color: #7c3aed; word-break: break-all; }

  .error { color: #ef4444; }
  .empty { color: #666; }

  .room-list { display: flex; flex-direction: column; gap: 0.5rem; }
  .room-card { display: flex; justify-content: space-between; align-items: center; background: #1a1a2e; border: 1px solid #333; border-radius: 6px; padding: 0.75rem 1rem; }
  .room-info { display: flex; gap: 1rem; align-items: center; }
  .room-type { background: #7c3aed33; color: #7c3aed; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.85rem; }
  .room-members { color: #aaa; }
  .room-status { font-size: 0.8rem; color: #666; }
  .room-status.active { color: #22c55e; }

  .room-card button { background: #333; color: #e0e0e0; border: 1px solid #555; padding: 0.4rem 0.8rem; border-radius: 4px; cursor: pointer; }
  .room-card button:hover { background: #444; }
</style>
