<script lang="ts">
  import { push } from 'svelte-spa-router';
  import { getAuth } from '../lib/stores/auth.svelte';

  const auth = getAuth();
  let email = $state('');
  let password = $state('');
  let nickname = $state('');
  let error = $state('');
  let loading = $state(false);

  async function handleRegister(e: Event) {
    e.preventDefault();
    error = '';
    loading = true;
    try {
      await auth.register(email, password, nickname);
      push('/lobby');
    } catch (err: any) {
      error = err.message;
    } finally {
      loading = false;
    }
  }
</script>

<div class="form-container">
  <h2>회원가입</h2>
  <form onsubmit={handleRegister}>
    <label>닉네임 <input bind:value={nickname} minlength="2" maxlength="20" required /></label>
    <label>이메일 <input type="email" bind:value={email} required /></label>
    <label>비밀번호 <input type="password" bind:value={password} minlength="8" required /></label>
    {#if error}<p class="error">{error}</p>{/if}
    <button type="submit" disabled={loading}>{loading ? '가입 중...' : '회원가입'}</button>
  </form>
  <p class="link">이미 계정이 있으신가요? <a href="#/login">로그인</a></p>
</div>

<style>
  .form-container { max-width: 400px; margin: 2rem auto; }
  h2 { text-align: center; color: #7c3aed; margin-bottom: 2rem; }
  form { display: flex; flex-direction: column; gap: 1rem; }
  label { display: flex; flex-direction: column; gap: 0.3rem; color: #aaa; font-size: 0.9rem; }
  input { padding: 0.6rem; border: 1px solid #444; border-radius: 6px; background: #1a1a2e; color: #e0e0e0; font-size: 1rem; }
  input:focus { outline: none; border-color: #7c3aed; }
  button[type="submit"] { background: #7c3aed; color: white; border: none; padding: 0.75rem; border-radius: 6px; font-size: 1rem; cursor: pointer; }
  button:disabled { opacity: 0.6; }
  .error { color: #ef4444; margin: 0; }
  .link { text-align: center; color: #888; margin-top: 1rem; }
  .link a { color: #7c3aed; }
</style>
