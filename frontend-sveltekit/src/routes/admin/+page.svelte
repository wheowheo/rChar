<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { getAuth } from '$lib/stores/auth.svelte';
  import { api } from '$lib/api/client';

  const auth = getAuth();
  let stats = $state<any>(null);
  let users = $state<any>(null);
  let search = $state('');

  onMount(async () => {
    auth.init();
    if (!auth.isAdmin) { goto('/lobby'); return; }
    await loadData();
  });

  async function loadData() {
    try {
      [stats, users] = await Promise.all([
        api.getStats(),
        api.getUsers(1, search || undefined),
      ]);
    } catch {}
  }

  async function handleSearch() {
    users = await api.getUsers(1, search || undefined);
  }
</script>

<div class="admin">
  <h2>관리자 대시보드</h2>

  {#if stats}
    <div class="stats-grid">
      <div class="stat-card">
        <span class="stat-value">{stats.totalUsers}</span>
        <span class="stat-label">총 사용자</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">{stats.activeRooms}</span>
        <span class="stat-label">활성 방</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">{stats.totalMessages}</span>
        <span class="stat-label">총 메시지</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">{stats.activeSessions}</span>
        <span class="stat-label">활성 세션</span>
      </div>
    </div>
  {/if}

  <h3>사용자 관리</h3>
  <form onsubmit={(e) => { e.preventDefault(); handleSearch(); }}>
    <input bind:value={search} placeholder="이메일 또는 닉네임 검색..." />
    <button type="submit">검색</button>
  </form>

  {#if users?.data}
    <table>
      <thead>
        <tr>
          <th>닉네임</th>
          <th>이메일</th>
          <th>역할</th>
          <th>메시지</th>
          <th>가입일</th>
        </tr>
      </thead>
      <tbody>
        {#each users.data as user}
          <tr>
            <td>{user.nickname}</td>
            <td>{user.email}</td>
            <td><span class="role" class:admin={user.role === 'ADMIN'}>{user.role}</span></td>
            <td>{user._count.messages}</td>
            <td>{new Date(user.createdAt).toLocaleDateString()}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</div>

<style>
  .admin { max-width: 800px; margin: 0 auto; }
  h2 { color: #7c3aed; }
  h3 { color: #aaa; margin-top: 2rem; }

  .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; }
  .stat-card { background: #1a1a2e; border: 1px solid #333; border-radius: 8px; padding: 1.5rem; text-align: center; }
  .stat-value { display: block; font-size: 2rem; font-weight: bold; color: #7c3aed; }
  .stat-label { color: #888; font-size: 0.9rem; }

  form { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
  form input { flex: 1; padding: 0.5rem; background: #1a1a2e; border: 1px solid #444; border-radius: 6px; color: #e0e0e0; }
  form button { background: #7c3aed; color: white; border: none; padding: 0.5rem 1rem; border-radius: 6px; cursor: pointer; }

  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 0.6rem; text-align: left; border-bottom: 1px solid #333; }
  th { color: #888; font-weight: 500; }
  .role { background: #333; padding: 0.15rem 0.4rem; border-radius: 4px; font-size: 0.8rem; }
  .role.admin { background: #7c3aed33; color: #7c3aed; }
</style>
