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

<div class="auth-page">
  <div class="auth-card">
    <div class="auth-logo">
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <rect width="32" height="32" rx="8" fill="var(--teams-brand)"/>
        <path d="M10 12h12M10 16h8M10 20h10" stroke="white" stroke-width="2" stroke-linecap="round"/>
      </svg>
    </div>
    <h2>회원가입</h2>
    <p class="auth-desc">rChar 계정을 만드세요</p>

    <form onsubmit={handleRegister}>
      <div class="field">
        <label for="nickname">닉네임</label>
        <input id="nickname" bind:value={nickname} placeholder="2~20자" minlength="2" maxlength="20" required />
      </div>
      <div class="field">
        <label for="email">이메일</label>
        <input id="email" type="email" bind:value={email} placeholder="name@example.com" required />
      </div>
      <div class="field">
        <label for="password">비밀번호</label>
        <input id="password" type="password" bind:value={password} placeholder="8자 이상" minlength="8" required />
      </div>
      {#if error}
        <div class="error-bar">{error}</div>
      {/if}
      <button type="submit" class="btn-submit" disabled={loading}>
        {loading ? '가입 중...' : '회원가입'}
      </button>
    </form>
    <p class="auth-link">이미 계정이 있으신가요? <a href="#/login">로그인</a></p>
  </div>
</div>

<style>
  .auth-page {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: calc(100vh - 48px);
    padding: 24px;
  }

  .auth-card {
    width: 100%;
    max-width: 360px;
    background: var(--teams-surface);
    border: 1px solid var(--teams-border-subtle);
    border-radius: var(--teams-radius-lg);
    padding: 32px;
  }

  .auth-logo { margin-bottom: 16px; }

  h2 {
    font-size: 20px;
    font-weight: 600;
    color: var(--teams-text);
    margin-bottom: 4px;
  }

  .auth-desc {
    color: var(--teams-text-secondary);
    font-size: 13px;
    margin-bottom: 24px;
  }

  form { display: flex; flex-direction: column; gap: 16px; }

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
    transition: border-color 0.1s;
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
  }

  .btn-submit {
    padding: 8px 16px;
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

  .btn-submit:hover:not(:disabled) { background: var(--teams-brand-hover); }
  .btn-submit:disabled { opacity: 0.5; cursor: default; }

  .auth-link {
    text-align: center;
    font-size: 13px;
    color: var(--teams-text-secondary);
    margin-top: 16px;
  }

  .auth-link a { color: var(--teams-brand); text-decoration: none; }
  .auth-link a:hover { text-decoration: underline; }
</style>
