const API_BASE = 'http://localhost:3000';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error.message || res.statusText);
  }

  return res.json();
}

export const api = {
  // Auth
  register: (data: { email: string; password: string; nickname: string }) =>
    request<any>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),

  login: (data: { email: string; password: string }) =>
    request<any>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  guest: (data: { nickname: string; inviteCode: string }) =>
    request<any>('/auth/guest', { method: 'POST', body: JSON.stringify(data) }),

  getMe: () => request<any>('/users/me'),

  // Room
  createRoom: (data: { type: string; maxMembers?: number }) =>
    request<any>('/rooms', { method: 'POST', body: JSON.stringify(data) }),

  joinRoom: (roomId: string) =>
    request<any>(`/rooms/${roomId}/join`, { method: 'POST' }),

  leaveRoom: (roomId: string) =>
    request<any>(`/rooms/${roomId}/leave`, { method: 'DELETE' }),

  getActiveRooms: () => request<any[]>('/rooms'),

  matchRandom: () =>
    request<any>('/rooms/match/random', { method: 'POST' }),

  matchVoice: () =>
    request<any>('/rooms/match/voice', { method: 'POST' }),

  cancelMatch: () =>
    request<any>('/rooms/match/cancel', { method: 'DELETE' }),

  // Invite
  createInvite: (roomId?: string) =>
    request<any>('/invites', { method: 'POST', body: JSON.stringify({ roomId }) }),

  verifyInvite: (code: string) =>
    request<any>(`/invites/${code}/verify`),

  // Chat
  getMessages: (roomId: string, page = 1) =>
    request<any>(`/chat/${roomId}/messages?page=${page}`),

  // Admin
  getStats: () => request<any>('/admin/stats'),
  getUsers: (page = 1, search?: string) =>
    request<any>(`/admin/users?page=${page}${search ? `&search=${search}` : ''}`),
  getUserDetail: (id: string) => request<any>(`/admin/users/${id}`),
};
