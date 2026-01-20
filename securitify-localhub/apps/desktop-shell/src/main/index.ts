import { app, BrowserWindow, ipcMain, shell, nativeTheme } from 'electron';
import { join } from 'path';
import { ServerManager } from './server-manager.js';
import { existsSync, promises as fs } from 'fs';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

let mainWindow: BrowserWindow | null = null;
const serverManager = new ServerManager();

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 800,
    backgroundColor: '#0f172a',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0f172a',
      symbolColor: '#f8fafc',
      height: 48,
    },
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
    },
    show: false,
    frame: false,
    resizable: true,
    fullscreenable: true,
  });

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(join(__dirname, '../../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    if (isDev) {
      mainWindow?.webContents.openDevTools();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('render-process-gone', (event, details) => {
    console.error('Render process gone:', details);
  });

  // IPC handlers for window controls
  ipcMain.handle('window-minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('window-maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow?.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });

  ipcMain.handle('window-close', () => {
    mainWindow?.close();
  });

  ipcMain.handle('window-is-maximized', () => {
    return mainWindow?.isMaximized() ?? false;
  });

  // Server management handlers
  ipcMain.handle('server-start', async () => {
    const result = await serverManager.start();
    return result;
  });

  ipcMain.handle('server-stop', async () => {
    const result = await serverManager.stop();
    return result;
  });

  ipcMain.handle('server-get-status', async () => {
    return serverManager.getStatus();
  });

  ipcMain.handle('server-get-url', async () => {
    return serverManager.getServerUrl();
  });

  // Theme handler
  ipcMain.handle('theme-get-system-theme', () => {
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
  });

  nativeTheme.on('updated', () => {
    mainWindow?.webContents.send('theme-changed', 
      nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
    );
  });

  // Handle app updates check
  ipcMain.handle('app-check-updates', async () => {
    // Placeholder for update checking logic
    return { available: false, version: app.getVersion() };
  });

  // Handle dialog for file operations
  ipcMain.handle('dialog-show-open-dialog', async (event, options) => {
    const { dialog } = await import('electron');
    return dialog.showOpenDialog(mainWindow!, options);
  });

  ipcMain.handle('dialog-show-save-dialog', async (event, options) => {
    const { dialog } = await import('electron');
    return dialog.showSaveDialog(mainWindow!, options);
  });
}

async function checkServerExists(): Promise<boolean> {
  const serverPath = join(__dirname, '../../packages/server/dist/index.js');
  const serverDistPath = join(__dirname, '../../../packages/server/dist/index.js');
  
  return existsSync(serverPath) || existsSync(serverDistPath);
}

async function initializeApp(): Promise<void> {
  await app.whenReady();
  
  // Check if server build exists
  const serverExists = await checkServerExists();
  if (!serverExists && !isDev) {
    console.warn('Server build not found. Running in dev mode only.');
  }
  
  await createWindow();
  
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
  
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
  
  // Prevent navigation to external URLs
  app.on('web-contents-created', (event, contents) => {
    contents.on('will-navigate', (event, navigationUrl) => {
      if (!navigationUrl.startsWith('http://localhost:5173') && 
          !navigationUrl.startsWith('app://-')) {
        event.preventDefault();
      }
    });
  });
}

// Start the application
initializeApp().catch(console.error);

export { mainWindow, serverManager };
