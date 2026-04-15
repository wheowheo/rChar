import { api } from '$lib/api/client';

interface User {
  id: string;
  email?: string;
  nickname: string;
  role?: string;
  isGuest?: boolean;
}

let user = $state<User | null>(null);
let isLoggedIn = $state(false);
const isAdmin = $derived(user?.role === 'ADMIN');

function saveSession(res: { accessToken: string; refreshToken: string; user: User }) {
  localStorage.setItem('accessToken', res.accessToken);
  localStorage.setItem('refreshToken', res.refreshToken);
  localStorage.setItem('user', JSON.stringify(res.user));
  user = res.user;
  isLoggedIn = true;
}

export function getAuth() {
  function init() {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('accessToken');
    const stored = localStorage.getItem('user');
    if (token && stored) {
      user = JSON.parse(stored);
      isLoggedIn = true;
    }
  }

  async function login(email: string, password: string) {
    const res = await api.login({ email, password });
    saveSession(res);
  }

  async function register(email: string, password: string, nickname: string) {
    const res = await api.register({ email, password, nickname });
    saveSession(res);
  }

  async function guestLogin(nickname: string, inviteCode: string) {
    const res = await api.guest({ nickname, inviteCode });
    saveSession(res);
    return { roomId: res.roomId as string | null };
  }

  function logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    user = null;
    isLoggedIn = false;
  }

  return {
    get user() { return user; },
    get isLoggedIn() { return isLoggedIn; },
    get isAdmin() { return isAdmin; },
    init,
    login,
    register,
    guestLogin,
    logout,
  };
}
