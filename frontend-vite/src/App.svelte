<script lang="ts">
  import { onMount } from 'svelte';
  import Router, { push } from 'svelte-spa-router';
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

<div class="app">
  <header>
    <nav>
      <a href="#/" class="logo">rChar</a>
      <div class="nav-links">
        {#if auth.isLoggedIn}
          <a href="#/lobby">로비</a>
          {#if auth.isAdmin}
            <a href="#/admin">관리자</a>
          {/if}
          <span class="user-info">{auth.user?.nickname}</span>
          <button onclick={handleLogout}>로그아웃</button>
        {:else}
          <a href="#/login">로그인</a>
          <a href="#/register">회원가입</a>
        {/if}
      </div>
    </nav>
  </header>

  <main>
    <Router {routes} />
  </main>
</div>

<style>
  .app {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }

  header {
    background: #1a1a2e;
    border-bottom: 1px solid #333;
    padding: 0 1rem;
  }

  nav {
    max-width: 1200px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 56px;
  }

  .logo {
    font-size: 1.5rem;
    font-weight: bold;
    color: #7c3aed;
    text-decoration: none;
  }

  .nav-links {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .nav-links a {
    color: #aaa;
    text-decoration: none;
  }

  .nav-links a:hover {
    color: #fff;
  }

  .user-info {
    color: #7c3aed;
    font-weight: 500;
  }

  button {
    background: #333;
    color: #e0e0e0;
    border: 1px solid #555;
    padding: 0.4rem 0.8rem;
    border-radius: 4px;
    cursor: pointer;
  }

  button:hover {
    background: #444;
  }

  main {
    flex: 1;
    max-width: 1200px;
    margin: 0 auto;
    padding: 2rem 1rem;
    width: 100%;
  }
</style>
