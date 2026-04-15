<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import { getAuth } from '../lib/stores/auth.svelte';
  import { api } from '../lib/api/client';

  const auth = getAuth();
  let stats = $state<any>(null);
  let users = $state<any>(null);
  let search = $state('');

  onMount(async () => {
    if (!auth.isAdmin) { push('/lobby'); return; }
    [stats, users] = await Promise.all([api.getStats(), api.getUsers()]);
  });

  async function handleSearch() {
    users = await api.getUsers(1, search || undefined);
  }
</script>

<div class="admin">
  <div class="admin-header">
    <h2>관리자 대시보드</h2>
  </div>

  {#if stats}
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon users">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05C16.19 13.89 17 15.02 17 16.5V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>
        </div>
        <div class="stat-info">
          <span class="stat-val">{stats.totalUsers}</span>
          <span class="stat-lbl">총 사용자</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon rooms">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/></svg>
        </div>
        <div class="stat-info">
          <span class="stat-val">{stats.activeRooms}</span>
          <span class="stat-lbl">활성 방</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon msgs">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>
        </div>
        <div class="stat-info">
          <span class="stat-val">{stats.totalMessages}</span>
          <span class="stat-lbl">총 메시지</span>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon sessions">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
        </div>
        <div class="stat-info">
          <span class="stat-val">{stats.activeSessions}</span>
          <span class="stat-lbl">활성 세션</span>
        </div>
      </div>
    </div>
  {/if}

  <div class="section">
    <div class="section-title">
      <h3>사용자 관리</h3>
    </div>
    <form class="search-bar" onsubmit={(e) => { e.preventDefault(); handleSearch(); }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--teams-text-disabled)"><path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
      <input bind:value={search} placeholder="이름 또는 이메일로 검색..." />
      <button type="submit">검색</button>
    </form>

    {#if users?.data}
      <div class="user-table">
        <div class="table-head">
          <span class="col-name">닉네임</span>
          <span class="col-email">이메일</span>
          <span class="col-role">역할</span>
          <span class="col-msg">메시지</span>
          <span class="col-date">가입일</span>
        </div>
        {#each users.data as user}
          <div class="table-row">
            <span class="col-name">
              <div class="row-avatar">{user.nickname.charAt(0).toUpperCase()}</div>
              {user.nickname}
            </span>
            <span class="col-email">{user.email}</span>
            <span class="col-role">
              <span class="role-badge" class:admin={user.role === 'ADMIN'}>{user.role}</span>
            </span>
            <span class="col-msg">{user._count.messages}</span>
            <span class="col-date">{new Date(user.createdAt).toLocaleDateString()}</span>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .admin {
    max-width: 900px;
    margin: 0 auto;
    padding: 24px;
  }

  .admin-header {
    margin-bottom: 20px;
  }

  h2 {
    font-size: 18px;
    font-weight: 600;
    color: var(--teams-text);
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
    margin-bottom: 24px;
  }

  .stat-card {
    display: flex;
    align-items: center;
    gap: 12px;
    background: var(--teams-surface);
    border: 1px solid var(--teams-border-subtle);
    border-radius: var(--teams-radius-lg);
    padding: 16px;
  }

  .stat-icon {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .stat-icon.users { background: rgba(98, 100, 167, 0.2); color: var(--teams-brand); }
  .stat-icon.rooms { background: rgba(127, 186, 122, 0.2); color: var(--teams-success); }
  .stat-icon.msgs { background: rgba(242, 198, 97, 0.2); color: var(--teams-warning); }
  .stat-icon.sessions { background: rgba(98, 100, 167, 0.2); color: var(--teams-brand); }

  .stat-info { display: flex; flex-direction: column; }

  .stat-val {
    font-size: 22px;
    font-weight: 700;
    color: var(--teams-text);
    line-height: 1.2;
  }

  .stat-lbl {
    font-size: 12px;
    color: var(--teams-text-secondary);
  }

  .section { margin-top: 8px; }

  .section-title {
    margin-bottom: 12px;
  }

  h3 {
    font-size: 15px;
    font-weight: 600;
    color: var(--teams-text);
  }

  .search-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
    background: var(--teams-bg);
    border: 1px solid var(--teams-border);
    border-radius: var(--teams-radius);
    padding: 0 12px;
  }

  .search-bar input {
    flex: 1;
    padding: 8px 0;
    background: transparent;
    border: none;
    color: var(--teams-text);
    font-size: 13px;
    font-family: inherit;
    outline: none;
  }

  .search-bar input::placeholder { color: var(--teams-text-disabled); }

  .search-bar button {
    padding: 4px 12px;
    background: var(--teams-brand);
    color: white;
    border: none;
    border-radius: var(--teams-radius);
    font-size: 12px;
    font-weight: 600;
    font-family: inherit;
    cursor: pointer;
  }

  .user-table {
    background: var(--teams-surface);
    border: 1px solid var(--teams-border-subtle);
    border-radius: var(--teams-radius-lg);
    overflow: hidden;
  }

  .table-head, .table-row {
    display: grid;
    grid-template-columns: 1.5fr 2fr 0.7fr 0.7fr 1fr;
    padding: 10px 16px;
    align-items: center;
    gap: 8px;
  }

  .table-head {
    background: var(--teams-surface-raised);
    font-size: 12px;
    font-weight: 600;
    color: var(--teams-text-secondary);
    border-bottom: 1px solid var(--teams-border-subtle);
  }

  .table-row {
    font-size: 13px;
    color: var(--teams-text);
    border-bottom: 1px solid var(--teams-border-subtle);
    transition: background 0.1s;
  }

  .table-row:last-child { border-bottom: none; }
  .table-row:hover { background: var(--teams-surface-hover); }

  .col-name {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 500;
  }

  .row-avatar {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--teams-brand);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 600;
    flex-shrink: 0;
  }

  .col-email { color: var(--teams-text-secondary); }
  .col-msg { text-align: center; }
  .col-date { color: var(--teams-text-secondary); font-size: 12px; }

  .role-badge {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 10px;
    background: var(--teams-surface-raised);
    color: var(--teams-text-secondary);
  }

  .role-badge.admin {
    background: var(--teams-brand-bg);
    color: var(--teams-brand);
  }
</style>
