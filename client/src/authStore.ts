import { create } from 'zustand';
import { api, getToken, setToken } from './api';

interface User {
  id: number;
  username: string;
  email: string;
  avatarUrl?: string | null;
}

interface AuthState {
  token: string | null;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: (code: string) => Promise<void>;
  logout: () => void;
  updateUser: (patch: Partial<User>) => void;
}

function loadUser(): User | null {
  try {
    return JSON.parse(localStorage.getItem('user') ?? 'null');
  } catch {
    return null;
  }
}

export const useAuth = create<AuthState>((set, get) => ({
  token: getToken(),
  user: loadUser(),

  login: async (email, password) => {
    const data = await api<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setToken(data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    set({ token: data.token, user: data.user });
  },

  register: async (username, email, password) => {
    await api('/auth/register', {
      method: 'POST',
      body: { username, email, password },
    });
    await get().login(email, password);
  },

  loginWithGoogle: async (code) => {
    const data = await api<{ token: string; user: User }>('/auth/google', {
      method: 'POST',
      body: { code },
    });
    setToken(data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    set({ token: data.token, user: data.user });
  },

  updateUser: (patch) => {
    const cur = get().user;
    if (!cur) return;
    const user = { ...cur, ...patch };
    localStorage.setItem('user', JSON.stringify(user));
    set({ user });
  },

  logout: () => {
    setToken(null);
    localStorage.removeItem('user');
    set({ token: null, user: null });
  },
}));
