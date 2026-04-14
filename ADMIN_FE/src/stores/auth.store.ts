import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ProfileUser } from '@/types';

interface AuthStore {
  token: string | null;
  user: ProfileUser | null;
  isAuthenticated: boolean;
  setAuth: (token: string, user: ProfileUser) => void;
  clearAuth: () => void;
  updateUser: (user: Partial<ProfileUser>) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      setAuth: (token, user) => set({ token, user, isAuthenticated: true }),
      clearAuth: () => set({ token: null, user: null, isAuthenticated: false }),
      updateUser: (userData) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...userData } : null,
        })),
    }),
    { name: 'ql-auth-storage' }
  )
);
