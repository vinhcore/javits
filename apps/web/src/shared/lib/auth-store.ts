import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
}

interface AuthState {
  user: AuthUser | null;
  access: string | null;
  refresh: string | null;
  setSession: (user: AuthUser, access: string, refresh: string) => void;
  setTokens: (access: string, refresh: string) => void;
  clear: () => void;
}

/**
 * Persist tokens in localStorage. NOTE: cho production cao security có thể
 * chuyển sang httpOnly cookie + CSRF token (server-side cookie set ở route
 * handler). Hiện tại localStorage đơn giản hơn cho SPA.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      access: null,
      refresh: null,
      setSession: (user, access, refresh) => set({ user, access, refresh }),
      setTokens: (access, refresh) => set({ access, refresh }),
      clear: () => set({ user: null, access: null, refresh: null }),
    }),
    {
      name: 'javits.auth',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
