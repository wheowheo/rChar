<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import { getAuth } from '../lib/stores/auth.svelte';
  import { api } from '../lib/api/client';

  let { params } = $props<{ params: { code: string } }>();

  const auth = getAuth();
  let nickname = $state('');
  let error = $state('');
  let loading = $state(false);
  let valid = $state<boolean | null>(null);
  let roomId = $state<string | null>(null);

  onMount(async () => {
    try {
      const res = await api.verifyInvite(params.code);
      valid = res.valid;
      roomId = res.roomId;
    } catch (err: any) {
      valid = false;
      error = err.message;
    }
  });

  async function handleGuestJoin(e: Event) {
    e.preventDefault();
    loading = true;
    error = '';
    try {
      const res = await auth.guestLogin(nickname, params.code);
      push(res.roomId ? `/room/${res.roomId}` : '/lobby');
    } catch (err: any) { error = err.message; }
    finally { loading = false; }
  }

  async function handleLoggedInJoin() {
    loading = true;
    error = '';
    try {
      if (roomId) push(`/room/${roomId}`);
    } catch (err: any) { error = err.message; }
    finally { loading = false; }
  }
</script>

<div class="invite-page">
  <div class="invite-card">
    {#if valid === null}
      <div class="loading-state">
        <div class="spinner"></div>
        <p>초대 코드 확인 중...</p>
      </div>
    {:else if !valid}
      <div class="error-icon">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="var(--teams-danger)"><path d="M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z"/></svg>
      </div>
      <h2>유효하지 않은 초대</h2>
      <p class="invite-desc">{error}</p>
    {:else if auth.isLoggedIn}
      <div class="invite-icon">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="var(--teams-brand)"><path d="M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05C16.19 13.89 17 15.02 17 16.5V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>
      </div>
      <h2>모임에 초대되었습니다</h2>
      <p class="invite-desc">{auth.user?.nickname}님, 방에 참여하시겠습니까?</p>
      {#if error}<div class="error-bar">{error}</div>{/if}
      <button class="btn-primary" onclick={handleLoggedInJoin} disabled={loading}>
        {loading ? '입장 중...' : '참여하기'}
      </button>
    {:else}
      <div class="invite-icon">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="var(--teams-brand)"><path d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
      </div>
      <h2>게스트로 참여하기</h2>
      <p class="invite-desc">닉네임을 입력하고 모임에 참여하세요</p>
      <form onsubmit={handleGuestJoin}>
        <div class="field">
          <label for="nickname">닉네임</label>
          <input id="nickname" bind:value={nickname} placeholder="2~20자" minlength="2" maxlength="20" required />
        </div>
        {#if error}<div class="error-bar">{error}</div>{/if}
        <button type="submit" class="btn-primary" disabled={loading}>
          {loading ? '입장 중...' : '참여하기'}
        </button>
      </form>
    {/if}
  </div>
</div>

<style>
  .invite-page {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: calc(100vh - 48px);
    padding: 24px;
  }

  .invite-card {
    width: 100%;
    max-width: 400px;
    background: var(--teams-surface);
    border: 1px solid var(--teams-border-subtle);
    border-radius: var(--teams-radius-lg);
    padding: 40px 32px;
    text-align: center;
  }

  .loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    color: var(--teams-text-secondary);
  }

  .spinner {
    width: 32px;
    height: 32px;
    border: 3px solid var(--teams-border);
    border-top-color: var(--teams-brand);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  .invite-icon, .error-icon { margin-bottom: 16px; }

  h2 {
    font-size: 20px;
    font-weight: 600;
    color: var(--teams-text);
    margin-bottom: 8px;
  }

  .invite-desc {
    color: var(--teams-text-secondary);
    font-size: 13px;
    margin-bottom: 24px;
  }

  form { display: flex; flex-direction: column; gap: 16px; text-align: left; }

  .field { display: flex; flex-direction: column; gap: 4px; }

  label {
    font-size: 13px;
    font-weight: 500;
    color: var(--teams-text);
  }

  input {
    padding: 8px 12px;
    background: var(--teams-bg);
    border: 1px solid var(--teams-border);
    border-radius: var(--teams-radius);
    color: var(--teams-text);
    font-size: 14px;
    font-family: inherit;
    outline: none;
  }

  input::placeholder { color: var(--teams-text-disabled); }
  input:focus { border-color: var(--teams-brand); box-shadow: 0 0 0 1px var(--teams-brand); }

  .error-bar {
    background: rgba(196, 49, 75, 0.12);
    border: 1px solid var(--teams-danger);
    border-radius: var(--teams-radius);
    padding: 8px 12px;
    font-size: 12px;
    color: var(--teams-danger);
    text-align: left;
  }

  .btn-primary {
    padding: 8px 20px;
    background: var(--teams-brand);
    color: white;
    border: none;
    border-radius: var(--teams-radius);
    font-size: 14px;
    font-weight: 600;
    font-family: inherit;
    cursor: pointer;
    transition: background 0.1s;
  }

  .btn-primary:hover:not(:disabled) { background: var(--teams-brand-hover); }
  .btn-primary:disabled { opacity: 0.5; cursor: default; }
</style>
