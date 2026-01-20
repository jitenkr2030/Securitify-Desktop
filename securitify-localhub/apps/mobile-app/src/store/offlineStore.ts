import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storage } from '../App';
import { api } from '../services/api';
import NetInfo from '@react-native-community/netinfo';

interface PendingOperation {
  id: string;
  type: 'incident' | 'check_in' | 'check_out' | 'status_change' | 'alert_ack';
  payload: unknown;
  timestamp: string;
  retryCount: number;
  maxRetries: number;
}

interface OfflineState {
  isOnline: boolean;
  pendingOperations: PendingOperation[];
  lastSyncTime: string | null;
  
  // Actions
  addOperation: (operation: Omit<PendingOperation, 'id' | 'timestamp' | 'retryCount'>) => void;
  removeOperation: (id: string) => void;
  updateOperation: (id: string, updates: Partial<PendingOperation>) => void;
  processQueue: () => Promise<void>;
  setOnlineStatus: (isOnline: boolean) => void;
  clearQueue: () => void;
}

export const useOfflineStore = create<OfflineState>()(
  persist(
    (set, get) => ({
      isOnline: true,
      pendingOperations: [],
      lastSyncTime: null,

      addOperation: (operation) => {
        const newOperation: PendingOperation = {
          ...operation,
          id: `${operation.type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date().toISOString(),
          retryCount: 0,
        };
        
        set((state) => ({
          pendingOperations: [...state.pendingOperations, newOperation],
        }));
        
        // Try to process immediately if online
        if (get().isOnline) {
          get().processQueue();
        }
      },

      removeOperation: (id) => {
        set((state) => ({
          pendingOperations: state.pendingOperations.filter((op) => op.id !== id),
        }));
      },

      updateOperation: (id, updates) => {
        set((state) => ({
          pendingOperations: state.pendingOperations.map((op) =>
            op.id === id ? { ...op, ...updates } : op
          ),
        }));
      },

      processQueue: async () => {
        const { pendingOperations, isOnline } = get();
        
        if (!isOnline || pendingOperations.length === 0) {
          return;
        }

        const operations = [...pendingOperations];
        const failedOperations: PendingOperation[] = [];

        for (const operation of operations) {
          try {
            await processOperation(operation);
            
            // Operation succeeded, remove from queue
            set((state) => ({
              pendingOperations: state.pendingOperations.filter((op) => op.id !== operation.id),
            }));
          } catch (error) {
            // Operation failed
            if (operation.retryCount < operation.maxRetries) {
              // Increment retry count and keep in queue
              get().updateOperation(operation.id, {
                retryCount: operation.retryCount + 1,
              });
            } else {
              // Max retries reached, move to failed
              failedOperations.push(operation);
            }
          }
        }

        // Update last sync time
        if (operations.length > 0) {
          set({ lastSyncTime: new Date().toISOString() });
        }

        // If there are failed operations, notify user
        if (failedOperations.length > 0) {
          console.warn(`${failedOperations.length} operations failed after max retries`);
        }
      },

      setOnlineStatus: (isOnline) => {
        set({ isOnline });
        
        // Process queue when coming back online
        if (isOnline) {
          get().processQueue();
        }
      },

      clearQueue: () => {
        set({ pendingOperations: [], lastSyncTime: null });
      },
    }),
    {
      name: 'offline-storage',
      storage: createJSONStorage(() => ({
        getItem: (name) => {
          if (name === 'offline-storage') {
            return storage.getString(name) || null;
          }
          return null;
        },
        setItem: (name, value) => {
          if (name === 'offline-storage') {
            storage.set(name, value);
          }
        },
        removeItem: (name) => {
          if (name === 'offline-storage') {
            storage.delete(name);
          }
        },
      })),
    }
  )
);

// Helper function to process individual operations
async function processOperation(operation: PendingOperation): Promise<void> {
  switch (operation.type) {
    case 'incident':
      await api.createIncident(operation.payload as Parameters<typeof api.createIncident>[0]);
      break;
    case 'check_in':
      await api.checkIn(
        (operation.payload as { shiftId: string }).shiftId,
        (operation.payload as { location?: { lat: number; lng: number } }).location
      );
      break;
    case 'check_out':
      await api.checkOut(
        (operation.payload as { shiftId: string }).shiftId,
        (operation.payload as { location?: { lat: number; lng: number } }).location
      );
      break;
    case 'status_change':
      await api.updateStatus(operation.payload as 'on_duty' | 'on_break' | 'off_duty');
      break;
    case 'alert_ack':
      await api.acknowledgeAlert((operation.payload as { alertId: string }).alertId);
      break;
    default:
      throw new Error(`Unknown operation type: ${operation.type}`);
  }
}

// Setup network listener
export function setupNetworkListener(): () => void {
  return NetInfo.addEventListener((state) => {
    const isConnected = state.isConnected ?? true;
    useOfflineStore.getState().setOnlineStatus(isConnected);
  });
}

// Selector hooks
export const usePendingOperations = () => 
  useOfflineStore((state) => state.pendingOperations);

export const usePendingCount = () => 
  useOfflineStore((state) => state.pendingOperations.length);

export const useOnlineStatus = () => 
  useOfflineStore((state) => state.isOnline);
