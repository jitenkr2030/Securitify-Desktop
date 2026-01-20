import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { storage } from '../App';
import { User, Incident, Shift, Alert } from '@securitify/shared-types';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    try {
      const token = await SecureStore.getItemAsync('auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Failed to retrieve auth token:', error);
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Handle 401 Unauthorized - token expired
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = await SecureStore.getItemAsync('refresh_token');
        if (refreshToken) {
          const response = await axios.post(`${API_BASE_URL}/api/v1/auth/refresh`, {
            refreshToken,
          });

          const { accessToken, refreshToken: newRefreshToken } = response.data;
          
          await SecureStore.setItemAsync('auth_token', accessToken);
          await SecureStore.setItemAsync('refresh_token', newRefreshToken);

          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return apiClient(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, clear tokens and force logout
        await SecureStore.deleteItemAsync('auth_token');
        await SecureStore.deleteItemAsync('refresh_token');
        storage.delete('user_profile');
        
        // Trigger logout in the app
        if (originalRequest.url !== '/api/v1/auth/login') {
          window.dispatchEvent(new CustomEvent('forceLogout'));
        }
      }
    }

    return Promise.reject(error);
  }
);

// API Service Class
class APIService {
  // Auth endpoints
  async login(email: string, password: string): Promise<{ user: User; tokens: { accessToken: string; refreshToken: string } }> {
    const response = await apiClient.post('/api/v1/auth/login', { email, password });
    return response.data;
  }

  async logout(): Promise<void> {
    await apiClient.post('/api/v1/auth/logout');
  }

  async getProfile(): Promise<User> {
    const response = await apiClient.get('/api/v1/auth/profile');
    return response.data;
  }

  // Guards endpoints
  async getMyShifts(params?: { date?: string; status?: string }): Promise<Shift[]> {
    const response = await apiClient.get('/api/v1/shifts/my', { params });
    return response.data;
  }

  async checkIn(shiftId: string, location?: { lat: number; lng: number }): Promise<{ checkIn: { timestamp: string } }> {
    const response = await apiClient.post(`/api/v1/shifts/${shiftId}/check-in`, { location });
    return response.data;
  }

  async checkOut(shiftId: string, location?: { lat: number; lng: number }): Promise<{ checkOut: { timestamp: string } }> {
    const response = await apiClient.post(`/api/v1/shifts/${shiftId}/check-out`, { location });
    return response.data;
  }

  async updateStatus(status: 'on_duty' | 'on_break' | 'off_duty'): Promise<void> {
    await apiClient.post('/api/v1/guards/status', { status });
  }

  // Incidents endpoints
  async createIncident(data: {
    type: Incident['type'];
    title: string;
    description: string;
    location?: string;
    coordinates?: { lat: number; lng: number };
    severity: Incident['severity'];
    photos?: string[];
  }): Promise<Incident> {
    const response = await apiClient.post('/api/v1/incidents', data);
    return response.data;
  }

  async getMyIncidents(params?: { status?: string; limit?: number }): Promise<Incident[]> {
    const response = await apiClient.get('/api/v1/incidents/my', { params });
    return response.data;
  }

  async getIncident(id: string): Promise<Incident> {
    const response = await apiClient.get(`/api/v1/incidents/${id}`);
    return response.data;
  }

  // Alerts endpoints
  async getAlerts(params?: { unreadOnly?: boolean; limit?: number }): Promise<Alert[]> {
    const response = await apiClient.get('/api/v1/alerts', { params });
    return response.data;
  }

  async acknowledgeAlert(alertId: string): Promise<void> {
    await apiClient.post(`/api/v1/alerts/${alertId}/acknowledge`);
  }

  // Dashboard/Stats endpoints
  async getDashboardStats(): Promise<{
    todayShifts: number;
    activeIncidents: number;
    pendingAlerts: number;
    onDutyGuards: number;
  }> {
    const response = await apiClient.get('/api/v1/dashboard/stats');
    return response.data;
  }

  // Offline queue management
  addToQueue(operation: { type: string; payload: unknown; endpoint: string; method: string }): void {
    const queue = storage.getString('offline_queue');
    const currentQueue = queue ? JSON.parse(queue) : [];
    currentQueue.push({
      ...operation,
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
    });
    storage.set('offline_queue', JSON.stringify(currentQueue));
  }

  async processQueue(): Promise<void> {
    const queue = storage.getString('offline_queue');
    if (!queue) return;

    const operations = JSON.parse(queue);
    const remaining: typeof operations = [];

    for (const operation of operations) {
      try {
        await apiClient({
          method: operation.method,
          url: operation.endpoint,
          data: operation.payload,
        });
      } catch (error) {
        // Keep failed operations in queue
        remaining.push(operation);
      }
    }

    storage.set('offline_queue', JSON.stringify(remaining));
  }
}

export const api = new APIService();
export default apiClient;
