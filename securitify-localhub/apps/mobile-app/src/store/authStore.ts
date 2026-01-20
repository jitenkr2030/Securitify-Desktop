import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storage } from '../App';
import * as SecureStore from 'expo-secure-store';
import { User } from '@securitify/shared-types';
import { api } from '../services/api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  status: 'on_duty' | 'on_break' | 'off_duty';
  
  // Actions
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (user: Partial<User>) => void;
  setStatus: (status: 'on_duty' | 'on_break' | 'off_duty') => Promise<void>;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: true,
      status: 'off_duty',

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        try {
          const { user, tokens } = await api.login(email, password);
          
          // Store tokens securely
          await SecureStore.setItemAsync('auth_token', tokens.accessToken);
          await SecureStore.setItemAsync('refresh_token', tokens.refreshToken);
          
          // Store user profile locally
          storage.set('user_profile', JSON.stringify(user));
          
          set({
            user,
            isAuthenticated: true,
            isLoading: false,
            status: user.status || 'off_duty',
          });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: async () => {
        try {
          await api.logout();
        } catch (error) {
          console.error('Logout API call failed:', error);
        } finally {
          // Clear all stored data
          await SecureStore.deleteItemAsync('auth_token');
          await SecureStore.deleteItemAsync('refresh_token');
          storage.delete('user_profile');
          storage.delete('offline_queue');
          
          set({
            user: null,
            isAuthenticated: false,
            status: 'off_duty',
          });
        }
      },

      updateProfile: (userData: Partial<User>) => {
        const currentUser = get().user;
        if (currentUser) {
          const updatedUser = { ...currentUser, ...userData };
          storage.set('user_profile', JSON.stringify(updatedUser));
          set({ user: updatedUser });
        }
      },

      setStatus: async (status: 'on_duty' | 'on_break' | 'off_duty') => {
        try {
          await api.updateStatus(status);
          set({ status });
          
          // Update user profile
          const currentUser = get().user;
          if (currentUser) {
            const updatedUser = { ...currentUser, status };
            storage.set('user_profile', JSON.stringify(updatedUser));
            set({ user: updatedUser });
          }
        } catch (error) {
          console.error('Failed to update status:', error);
          throw error;
        }
      },

      checkAuth: async () => {
        set({ isLoading: true });
        try {
          const token = await SecureStore.getItemAsync('auth_token');
          const userData = storage.getString('user_profile');
          
          if (token && userData) {
            const user = JSON.parse(userData) as User;
            set({
              user,
              isAuthenticated: true,
              isLoading: false,
              status: user.status || 'off_duty',
            });
            
            // Validate token with server
            try {
              const freshUser = await api.getProfile();
              storage.set('user_profile', JSON.stringify(freshUser));
              set({ user: freshUser, status: freshUser.status || 'off_duty' });
            } catch {
              // Token invalid, force logout
              await get().logout();
            }
          } else {
            set({ isLoading: false });
          }
        } catch (error) {
          console.error('Auth check failed:', error);
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => ({
        getItem: (name) => {
          if (name === 'auth-storage') {
            return storage.getString(name) || null;
          }
          return null;
        },
        setItem: (name, value) => {
          if (name === 'auth-storage') {
            storage.set(name, value);
          }
        },
        removeItem: (name) => {
          if (name === 'auth-storage') {
            storage.delete(name);
          }
        },
      })),
      partialize: (state) => ({
        status: state.status,
      }),
    }
  )
);

// Helper hooks
export const useUser = () => useAuthStore((state) => state.user);
export const useAuthStatus = () => useAuthStore((state) => ({
  isAuthenticated: state.isAuthenticated,
  isLoading: state.isLoading,
}));
export const useGuardStatus = () => useAuthStore((state) => state.status);
