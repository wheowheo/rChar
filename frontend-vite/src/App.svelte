<script lang="ts">
  import { onMount } from 'svelte';
  import Router, { push, location } from 'svelte-spa-router';
  import { getAuth } from './lib/stores/auth.svelte';

  import Home from './pages/Home.svelte';
  import Login from './pages/Login.svelte';
  import Register from './pages/Register.svelte';
  import Lobby from './pages/Lobby.svelte';
  import Room from './pages/Room.svelte';
  import Admin from './pages/Admin.svelte';
  import Invite from './pages/Invite.svelte';

  const routes = {
    '/': Home,
    '/login': Login,
    '/register': Register,
    '/lobby': Lobby,
    '/room/:id': Room,
    '/admin': Admin,
    '/invite/:code': Invite,
  };

  const auth = getAuth();

  onMount(() => {
    auth.init();
  });

  function handleLogout() {
    auth.logout();
    push('/login');
  }
</script>

<div class="teams-app">
  <header class="teams-header">
    <div class="header-left">
      <a href="#/" class="app-logo">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <rect width="20" height="20" rx="4" fill="#6264a7"/>
          <path d="M6 7h8M6 10h5M6 13h7" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
        <span>rChar</span>
      </a>
    </div>

    <nav class="header-nav">
      {#if auth.isLoggedIn}
        <a href="#/lobby" class="nav-item" class:active={$location === '/lobby'}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d="M3 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4zm0 6a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6zm8 0a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-6z"/></svg>
          <span>로비</span>
        </a>
        {#if auth.isAdmin}
          <a href="#/admin" class="nav-item" class:active={$location === '/admin'}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d="M10 1a2 2 0 0 1 2 2v1.07A7.06 7.06 0 0 1 14.5 5.5l.76-.44a2 2 0 0 1 2.74.73l1 1.73a2 2 0 0 1-.73 2.74l-.76.44c.13.42.2.86.2 1.3s-.07.88-.2 1.3l.76.44a2 2 0 0 1 .73 2.74l-1 1.73a2 2 0 0 1-2.74.73l-.76-.44a7.06 7.06 0 0 1-2.5 1.43V18a2 2 0 0 1-4 0v-1.07a7.06 7.06 0 0 1-2.5-1.43l-.76.44a2 2 0 0 1-2.74-.73l-1-1.73a2 2 0 0 1 .73-2.74l.76-.44A5.58 5.58 0 0 1 4.5 10c0-.44.07-.88.2-1.3l-.76-.44a2 2 0 0 1-.73-2.74l1-1.73a2 2 0 0 1 2.74-.73l.76.44A7.06 7.06 0 0 1 10 2.07V1zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" transform="scale(0.85) translate(1.8,1.8)"/></svg>
            <span>관리자</span>
          </a>
        {/if}
      {/if}
    </nav>

    <div class="header-right">
      {#if auth.isLoggedIn}
        <div class="user-presence">
          <div class="avatar">{auth.user?.nickname?.charAt(0).toUpperCase()}</div>
          <span class="user-name">{auth.user?.nickname}</span>
        </div>
        <button class="header-btn" onclick={handleLogout} title="로그아웃">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M6 2a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V4h5v8H7v-1a1 1 0 0 0-2 0v2a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1H6zM1.7 7.3a1 1 0 0 0 0 1.4l2 2a1 1 0 0 0 1.4-1.4L4.42 8.5H9a1 1 0 0 0 0-2H4.41l.7-.7a1 1 0 0 0-1.42-1.42l-2 2z" transform="scale(0.9) translate(0.8,0.8)"/></svg>
        </button>
      {:else}
        <a href="#/login" class="header-btn-text">로그인</a>
      {/if}
    </div>
  </header>

  <main class="teams-main">
    <Router {routes} />
  </main>
</div>

<style>
  .teams-app {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }

  .teams-header {
    background: var(--teams-header);
    border-bottom: 1px solid var(--teams-border-subtle);
    height: 48px;
    display: flex;
    align-items: center;
    padding: 0 16px;
    gap: 16px;
    flex-shrink: 0;
    -webkit-app-region: drag;
  }

  .header-left {
    flex-shrink: 0;
  }

  .app-logo {
    display: flex;
    align-items: center;
    gap: 8px;
    text-decoration: none;
    color: var(--teams-text);
    font-weight: 600;
    font-size: 15px;
    -webkit-app-region: no-drag;
  }

  .header-nav {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    height: 100%;
  }

  .nav-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 16px;
    border-radius: var(--teams-radius);
    text-decoration: none;
    color: var(--teams-text-secondary);
    font-size: 13px;
    font-weight: 500;
    height: 32px;
    position: relative;
    -webkit-app-region: no-drag;
    transition: background 0.1s, color 0.1s;
  }

  .nav-item:hover {
    background: var(--teams-surface-hover);
    color: var(--teams-text);
  }

  .nav-item.active {
    color: var(--teams-brand);
  }

  .nav-item.active::after {
    content: '';
    position: absolute;
    bottom: -8px;
    left: 50%;
    transform: translateX(-50%);
    width: 24px;
    height: 3px;
    background: var(--teams-brand);
    border-radius: 2px 2px 0 0;
  }

  .header-right {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .user-presence {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .avatar {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--teams-brand);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 600;
  }

  .user-name {
    font-size: 12px;
    color: var(--teams-text-secondary);
  }

  .header-btn {
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: none;
    border: none;
    border-radius: var(--teams-radius);
    color: var(--teams-text-secondary);
    cursor: pointer;
    -webkit-app-region: no-drag;
  }

  .header-btn:hover {
    background: var(--teams-surface-hover);
    color: var(--teams-text);
  }

  .header-btn-text {
    padding: 6px 12px;
    border-radius: var(--teams-radius);
    text-decoration: none;
    color: var(--teams-text);
    font-size: 13px;
    font-weight: 500;
    background: var(--teams-brand);
    -webkit-app-region: no-drag;
  }

  .header-btn-text:hover {
    background: var(--teams-brand-hover);
  }

  .teams-main {
    flex: 1;
    overflow: auto;
  }
</style>
