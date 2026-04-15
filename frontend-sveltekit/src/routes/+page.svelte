<script lang="ts">
  import { getAuth } from '$lib/stores/auth.svelte';

  const auth = getAuth();
</script>

<div class="hero">
  <h1>rChar</h1>
  <p>랜덤 화상 채팅</p>

  {#if auth.isLoggedIn}
    <a href="/lobby" class="btn primary">로비 입장</a>
  {:else}
    <div class="actions">
      <a href="/login" class="btn primary">로그인</a>
      <a href="/register" class="btn secondary">회원가입</a>
    </div>
  {/if}
</div>

<style>
  .hero {
    text-align: center;
    padding: 4rem 0;
  }

  h1 {
    font-size: 3rem;
    color: #7c3aed;
    margin-bottom: 0.5rem;
  }

  p {
    color: #888;
    font-size: 1.2rem;
    margin-bottom: 2rem;
  }

  .actions {
    display: flex;
    gap: 1rem;
    justify-content: center;
  }

  .btn {
    padding: 0.75rem 2rem;
    border-radius: 8px;
    text-decoration: none;
    font-weight: 600;
    display: inline-block;
  }

  .btn.primary {
    background: #7c3aed;
    color: white;
  }

  .btn.primary:hover {
    background: #6d28d9;
  }

  .btn.secondary {
    background: #333;
    color: #e0e0e0;
    border: 1px solid #555;
  }

  .btn.secondary:hover {
    background: #444;
  }
</style>
