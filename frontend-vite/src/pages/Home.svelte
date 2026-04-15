<script lang="ts">
  import { getAuth } from '../lib/stores/auth.svelte';

  const auth = getAuth();
</script>

<div class="home">
  <div class="hero-card">
    <div class="hero-icon">
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <rect width="48" height="48" rx="12" fill="var(--teams-brand)"/>
        <path d="M15 18h18M15 24h12M15 30h15" stroke="white" stroke-width="2.5" stroke-linecap="round"/>
      </svg>
    </div>
    <h1>rChar에 오신 것을 환영합니다</h1>
    <p class="subtitle">랜덤 화상 & 보이스 채팅 플랫폼</p>
    <p class="desc">새로운 사람들과 1:1 영상통화, 보이스채팅, 그룹 통화를 시작하세요.</p>

    {#if auth.isLoggedIn}
      <a href="#/lobby" class="btn-primary">로비 입장</a>
    {:else}
      <div class="actions">
        <a href="#/login" class="btn-primary">로그인</a>
        <a href="#/register" class="btn-secondary">회원가입</a>
      </div>
    {/if}
  </div>

  <div class="features">
    <div class="feature-card">
      <div class="feature-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="var(--teams-brand)"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/></svg>
      </div>
      <h3>화상 채팅</h3>
      <p>랜덤 매칭으로 새로운 사람과 영상통화</p>
    </div>
    <div class="feature-card">
      <div class="feature-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="var(--teams-brand)"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1 1.93c-3.94-.49-7-3.85-7-7.93h2c0 3.31 2.69 6 6 6s6-2.69 6-6h2c0 4.08-3.06 7.44-7 7.93V19h3v2H9v-2h3v-3.07z"/></svg>
      </div>
      <h3>보이스 채팅</h3>
      <p>오디오 비주얼라이저와 함께 음성 대화</p>
    </div>
    <div class="feature-card">
      <div class="feature-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="var(--teams-brand)"><path d="M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05C16.19 13.89 17 15.02 17 16.5V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>
      </div>
      <h3>그룹 통화</h3>
      <p>최대 4명까지 함께하는 그룹 채팅방</p>
    </div>
  </div>
</div>

<style>
  .home {
    max-width: 720px;
    margin: 0 auto;
    padding: 48px 24px;
  }

  .hero-card {
    text-align: center;
    padding: 48px 32px;
    background: var(--teams-surface);
    border-radius: var(--teams-radius-lg);
    border: 1px solid var(--teams-border-subtle);
    margin-bottom: 32px;
  }

  .hero-icon {
    margin-bottom: 20px;
  }

  h1 {
    font-size: 24px;
    font-weight: 600;
    color: var(--teams-text);
    margin-bottom: 8px;
  }

  .subtitle {
    font-size: 16px;
    color: var(--teams-brand);
    font-weight: 500;
    margin-bottom: 8px;
  }

  .desc {
    color: var(--teams-text-secondary);
    margin-bottom: 24px;
    font-size: 14px;
  }

  .actions {
    display: flex;
    gap: 8px;
    justify-content: center;
  }

  .btn-primary {
    display: inline-flex;
    align-items: center;
    padding: 8px 20px;
    background: var(--teams-brand);
    color: white;
    border-radius: var(--teams-radius);
    text-decoration: none;
    font-size: 14px;
    font-weight: 600;
    transition: background 0.1s;
  }

  .btn-primary:hover { background: var(--teams-brand-hover); }

  .btn-secondary {
    display: inline-flex;
    align-items: center;
    padding: 8px 20px;
    background: transparent;
    color: var(--teams-text);
    border: 1px solid var(--teams-border);
    border-radius: var(--teams-radius);
    text-decoration: none;
    font-size: 14px;
    font-weight: 600;
    transition: background 0.1s;
  }

  .btn-secondary:hover { background: var(--teams-surface-hover); }

  .features {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
  }

  .feature-card {
    background: var(--teams-surface);
    border: 1px solid var(--teams-border-subtle);
    border-radius: var(--teams-radius-lg);
    padding: 24px 20px;
    text-align: center;
  }

  .feature-icon {
    margin-bottom: 12px;
  }

  .feature-card h3 {
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 6px;
    color: var(--teams-text);
  }

  .feature-card p {
    font-size: 12px;
    color: var(--teams-text-secondary);
  }
</style>
