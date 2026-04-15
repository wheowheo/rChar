<script lang="ts">
  import { getAuth } from '$lib/stores/auth.svelte';
  import { goto } from '$app/navigation';

  const auth = getAuth();
  let email = $state('');
  let password = $state('');
  let error = $state('');
  let loading = $state(false);

  async function handleLogin(e: Event) {
    e.preventDefault();
    error = '';
    loading = true;
    try {
      await auth.login(email, password);
      goto('/lobby');
    } catch (err: any) {
      error = err.message;
    } finally {
      loading = false;
    }
  }
</script>

<div class="form-container">
  <h2>로그인</h2>
  <form onsubmit={handleLogin}>
    <label>
      이메일
      <input type="email" bind:value={email} required />
    </label>
    <label>
      비밀번호
      <input type="password" bind:value={password} required />
    </label>
    {#if error}
      <p class="error">{error}</p>
    {/if}
    <button type="submit" disabled={loading}>
      {loading ? '로그인 중...' : '로그인'}
    </button>
  </form>
  <p class="link">계정이 없으신가요? <a href="/register">회원가입</a></p>
</div>

<style>
  .form-container {
    max-width: 400px;
    margin: 2rem auto;
  }

  h2 {
    text-align: center;
    color: #7c3aed;
    margin-bottom: 2rem;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    color: #aaa;
    font-size: 0.9rem;
  }

  input {
    padding: 0.6rem;
    border: 1px solid #444;
    border-radius: 6px;
    background: #1a1a2e;
    color: #e0e0e0;
    font-size: 1rem;
  }

  input:focus {
    outline: none;
    border-color: #7c3aed;
  }

  button[type="submit"] {
    background: #7c3aed;
    color: white;
    border: none;
    padding: 0.75rem;
    border-radius: 6px;
    font-size: 1rem;
    cursor: pointer;
    margin-top: 0.5rem;
  }

  button[type="submit"]:hover {
    background: #6d28d9;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .error {
    color: #ef4444;
    font-size: 0.9rem;
    margin: 0;
  }

  .link {
    text-align: center;
    color: #888;
    margin-top: 1rem;
  }

  .link a {
    color: #7c3aed;
  }
</style>
