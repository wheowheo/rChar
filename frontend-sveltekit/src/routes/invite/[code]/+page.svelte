<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { getAuth } from '$lib/stores/auth.svelte';
  import { api } from '$lib/api/client';

  const auth = getAuth();
  const inviteCode = page.params.code;

  let nickname = $state('');
  let error = $state('');
  let loading = $state(false);
  let valid = $state<boolean | null>(null);

  onMount(async () => {
    try {
      const res = await api.verifyInvite(inviteCode);
      valid = res.valid;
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
      await auth.guestLogin(nickname, inviteCode);
      goto('/lobby');
    } catch (err: any) {
      error = err.message;
    } finally {
      loading = false;
    }
  }
</script>

<div class="invite-page">
  {#if valid === null}
    <p>초대 코드 확인 중...</p>
  {:else if !valid}
    <h2>유효하지 않은 초대</h2>
    <p class="error">{error}</p>
  {:else if auth.isLoggedIn}
    <h2>초대 수락</h2>
    <p>이미 로그인되어 있습니다. 로비로 이동합니다.</p>
    <a href="/lobby" class="btn">로비로 이동</a>
  {:else}
    <h2>게스트 입장</h2>
    <form onsubmit={handleGuestJoin}>
      <label>
        닉네임
        <input bind:value={nickname} minlength="2" maxlength="20" required />
      </label>
      {#if error}
        <p class="error">{error}</p>
      {/if}
      <button type="submit" disabled={loading}>
        {loading ? '입장 중...' : '입장하기'}
      </button>
    </form>
  {/if}
</div>

<style>
  .invite-page { max-width: 400px; margin: 2rem auto; text-align: center; }
  h2 { color: #7c3aed; }
  form { display: flex; flex-direction: column; gap: 1rem; text-align: left; }
  label { display: flex; flex-direction: column; gap: 0.3rem; color: #aaa; }
  input { padding: 0.6rem; border: 1px solid #444; border-radius: 6px; background: #1a1a2e; color: #e0e0e0; font-size: 1rem; }
  button[type="submit"] { background: #7c3aed; color: white; border: none; padding: 0.75rem; border-radius: 6px; font-size: 1rem; cursor: pointer; }
  .btn { display: inline-block; background: #7c3aed; color: white; padding: 0.75rem 2rem; border-radius: 6px; text-decoration: none; }
  .error { color: #ef4444; }
</style>
