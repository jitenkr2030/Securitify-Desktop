import { app, Menu, Tray, nativeImage, BrowserWindow, shell } from 'electron';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { ServerManager } from './server-manager.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
let tray: Tray | null = null;
let contextMenu: Menu | null = null;
let mainWindow: BrowserWindow | null = null;
const serverManager = new ServerManager();

export function setMainWindow(window: BrowserWindow): void {
  mainWindow = window;
}

function getServerStatus(): string {
  const status = serverManager.getStatus();
  switch (status) {
    case 'running':
      return '🟢 Server Running';
    case 'stopped':
      return '🔴 Server Stopped';
    case 'starting':
      return '🟡 Starting...';
    case 'stopping':
      return '🟠 Stopping...';
    default:
      return '⚪ Unknown';
  }
}

function createTrayIcon(): Electron.NativeImage {
  // Create a simple tray icon
  const size = 16;
  const canvas = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${size}" height="${size}" fill="#0f172a" rx="2"/>
      <circle cx="${size/2}" cy="${size/2}" r="${size/2 - 3}" fill="#22c55e"/>
    </svg>
  `;
  
  return nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(canvas).toString('base64')}`
  );
}

export function createTray(): void {
  const iconPath = join(__dirname, '../../resources/icon.png');
  
  // Try to load custom icon, fallback to generated one
  if (existsSync(iconPath)) {
    tray = new Tray(iconPath);
  } else {
    tray = new Tray(createTrayIcon());
  }
  
  updateContextMenu();
  
  tray.setToolTip('Securitify LocalHub - Security Agency Platform');
  
  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
      }
    }
  });
  
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

export function updateContextMenu(): void {
  if (!tray) return;
  
  const status = getServerStatus();
  const serverUrl = serverManager.getServerUrl();
  
  contextMenu = Menu.buildFromTemplate([
    {
      label: 'Securitify LocalHub',
      enabled: false,
    },
    { type: 'separator' },
    {
      label: status,
      enabled: false,
    },
    {
      label: serverUrl ? `Server: ${serverUrl}` : 'Server: Not Available',
      enabled: false,
      visible: !!serverUrl,
    },
    { type: 'separator' },
    {
      label: 'Show Window',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Start Server',
      enabled: serverManager.getStatus() === 'stopped',
      click: async () => {
        await serverManager.start();
        updateContextMenu();
      },
    },
    {
      label: 'Stop Server',
      enabled: serverManager.getStatus() === 'running',
      click: async () => {
        await serverManager.stop();
        updateContextMenu();
      },
    },
    {
      label: 'Restart Server',
      enabled: serverManager.getStatus() === 'running',
      click: async () => {
        await serverManager.restart();
        updateContextMenu();
      },
    },
    { type: 'separator' },
    {
      label: 'Open API Docs',
      enabled: !!serverUrl,
      click: async () => {
        if (serverUrl) {
          await shell.openExternal(`${serverUrl}/api-docs`);
        }
      },
    },
    {
      label: 'Open Data Directory',
      click: async () => {
        const { join } = await import('path');
        const dataDir = join(app.getPath('userData'), 'data');
        await shell.openPath(dataDir);
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      accelerator: 'Command+Q',
      click: () => {
        app.quit();
      },
    },
  ]);
  
  tray.setContextMenu(contextMenu);
}

export function destroyTray(): void {
  if (tray) {
    tray.destroy();
    tray = null;
  }
  contextMenu = null;
}

// Update tray periodically
export function startStatusUpdater(intervalMs: number = 5000): void {
  setInterval(() => {
    updateContextMenu();
  }, intervalMs);
}

import { existsSync } from 'fs';
import { dirname } from 'path';
