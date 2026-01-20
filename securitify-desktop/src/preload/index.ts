import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

// Type definitions for exposed APIs
export interface ServerAPI {
  status: () => Promise<{
    running: boolean;
    port: number;
    pid: number | null;
    uptime: number;
  }>;
  start: () => Promise<boolean>;
  stop: () => Promise<boolean>;
  restart: () => Promise<boolean>;
  getUrls: () => { http: string; api: string };
}

export interface WindowAPI {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
  show: () => void;
}

export interface DatabaseAPI {
  backup: (path: string) => Promise<boolean>;
  restore: (path: string) => Promise<boolean>;
  getStats: () => Promise<{
    size: number;
    path: string;
  }>;
}

export interface SystemAPI {
  getVersion: () => string;
  getPlatform: () => NodeJS.Platform;
  openPath: (path: string) => Promise<void>;
  showItemInFolder: (path: string) => Promise<void>;
  checkForUpdates: () => Promise<{
    available: boolean;
    version?: string;
  }>;
}

// New simplified API for the dashboard UI
export interface ElectronAPI {
  // Window Controls
  windowMinimize: () => Promise<void>;
  windowMaximize: () => Promise<void>;
  windowClose: () => Promise<void>;
  windowIsMaximized: () => Promise<boolean>;
  
  // Server Management
  serverStart: () => Promise<{ success: boolean; url?: string; error?: string }>;
  serverStop: () => Promise<{ success: boolean; error?: string }>;
  serverGetStatus: () => Promise<'running' | 'stopped' | 'starting' | 'stopping'>;
  serverGetUrl: () => Promise<string | null>;
  onServerStatusChanged: (callback: (event: IpcRendererEvent, status: 'running' | 'stopped' | 'starting' | 'stopping', url: string | null) => void) => void;
  removeServerStatusChangedListener: (callback: (event: IpcRendererEvent, status: 'running' | 'stopped' | 'starting' | 'stopping', url: string | null) => void) => void;
  
  // Theme
  getTheme: () => Promise<'light' | 'dark'>;
  onThemeChanged: (callback: (event: IpcRendererEvent, theme: 'light' | 'dark') => void) => void;
  
  // App Updates
  checkForUpdates: () => Promise<{ available: boolean; version: string }>;
  
  // Dialog
  showOpenDialog: (options: Electron.OpenDialogOptions) => Promise<Electron.OpenDialogReturnValue>;
  showSaveDialog: (options: Electron.SaveDialogOptions) => Promise<Electron.SaveDialogReturnValue>;
  
  // Data Path
  getDataPath: () => Promise<string>;
}

// Expose protected methods that allow the renderer process to use
// the IPC bridge without exposing the entire ipcRenderer module
contextBridge.exposeInMainWorld('electronAPI', {
  // Legacy API (maintained for compatibility)
  server: {
    status: () => ipcRenderer.invoke('server:status'),
    start: () => ipcRenderer.invoke('server:start'),
    stop: () => ipcRenderer.invoke('server:stop'),
    restart: () => ipcRenderer.invoke('server:restart'),
    getUrls: () => ipcRenderer.invoke('server:getUrls')
  } as ServerAPI,

  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
    show: () => ipcRenderer.send('window:show')
  } as WindowAPI,

  database: {
    backup: (path: string) => ipcRenderer.invoke('database:backup', path),
    restore: (path: string) => ipcRenderer.invoke('database:restore', path),
    getStats: () => ipcRenderer.invoke('database:stats')
  } as DatabaseAPI,

  system: {
    getVersion: () => ipcRenderer.invoke('system:version'),
    getPlatform: () => ipcRenderer.invoke('system:platform'),
    openPath: (path: string) => ipcRenderer.invoke('system:openPath', path),
    showItemInFolder: (path: string) => ipcRenderer.invoke('system:showItemInFolder', path),
    checkForUpdates: () => ipcRenderer.invoke('system:checkUpdates')
  } as SystemAPI,

  onServerStatus: (callback: (status: unknown) => void) => {
    ipcRenderer.on('server:status-update', (_, status) => callback(status));
    return () => ipcRenderer.removeListener('server:status-update', callback);
  },

  onNotification: (callback: (notification: { title: string; body: string }) => void) => {
    ipcRenderer.on('notification', (_, data) => callback(data));
    return () => ipcRenderer.removeListener('notification', callback);
  },

  // New simplified API for dashboard
  // Window Controls
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  windowIsMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  
  // Server Management
  serverStart: () => ipcRenderer.invoke('server-start'),
  serverStop: () => ipcRenderer.invoke('server-stop'),
  serverGetStatus: () => ipcRenderer.invoke('server-get-status'),
  serverGetUrl: () => ipcRenderer.invoke('server-get-url'),
  onServerStatusChanged: (callback) => {
    ipcRenderer.on('server-status-changed', callback);
  },
  removeServerStatusChangedListener: (callback) => {
    ipcRenderer.removeListener('server-status-changed', callback);
  },
  
  // Theme
  getTheme: () => ipcRenderer.invoke('theme-get-system-theme'),
  onThemeChanged: (callback) => {
    ipcRenderer.on('theme-changed', callback);
  },
  
  // App Updates
  checkForUpdates: () => ipcRenderer.invoke('app-check-updates'),
  
  // Dialog
  showOpenDialog: (options) => ipcRenderer.invoke('dialog-show-open-dialog', options),
  showSaveDialog: (options) => ipcRenderer.invoke('dialog-show-save-dialog', options),
  
  // Data Path
  getDataPath: () => ipcRenderer.invoke('app-get-data-path'),
} as ElectronAPI);

// Type augmentation for the window object
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

// Log for debugging
console.log('[Preload] Electron API loaded successfully');
