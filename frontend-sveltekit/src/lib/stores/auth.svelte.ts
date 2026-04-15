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
let isAdmin = $state(false);

export function getAuth() {
  function init() {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('accessToken');
    const stored = localStorage.getItem('user');
    if (token && stored) {
      user = JSON.parse(stored);
      isLoggedIn = true;
      isAdmin = user?.role === 'ADMIN';
    }
  }

  async function login(email: string, password: string) {
    const res = await api.login({ email, password });
    localStorage.setItem('accessToken', res.accessToken);
    localStorage.setItem('refreshToken', res.refreshToken);
    localStorage.setItem('user', JSON.stringify(res.user));
    user = res.user;
    isLoggedIn = true;
    isAdmin = res.user.role === 'ADMIN';
  }

  async function register(email: string, password: string, nickname: string) {
    const res = await api.register({ email, password, nickname });
    localStorage.setItem('accessToken', res.accessToken);
    localStorage.setItem('refreshToken', res.refreshToken);
    localStorage.setItem('user', JSON.stringify(res.user));
    user = res.user;
    isLoggedIn = true;
    isAdmin = res.user.role === 'ADMIN';
  }

  async function guestLogin(nickname: string, inviteCode: string) {
    const res = await api.guest({ nickname, inviteCode });
    localStorage.setItem('accessToken', res.accessToken);
    localStorage.setItem('refreshToken', res.refreshToken);
    localStorage.setItem('user', JSON.stringify(res.user));
    user = res.user;
    isLoggedIn = true;
    isAdmin = false;
  }

  function logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    user = null;
    isLoggedIn = false;
    isAdmin = false;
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
