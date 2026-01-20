import { fork, ChildProcess, spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import os from 'os';

export interface ServerConfig {
  port: number;
  host: string;
  databaseUrl: string;
  environment: 'development' | 'production';
}

export interface ServerStatus {
  running: boolean;
  port: number;
  pid: number | null;
  uptime: number;
  lastError: string | null;
}

export class ServerManager {
  private serverProcess: ChildProcess | null = null;
  private config: ServerConfig;
  private startTime: Date | null = null;
  private statusListeners: Set<(status: ServerStatus) => void> = new Set();

  constructor(config?: Partial<ServerConfig>) {
    this.config = {
      port: config?.port || parseInt(process.env.PORT || '3000'),
      host: config?.host || '0.0.0.0',
      databaseUrl: config?.databaseUrl || 'file:./securitify-local.db',
      environment: (config?.environment as 'development' | 'production') || 
                  (process.env.NODE_ENV as 'development' | 'production') || 'development'
    };
  }

  get status(): ServerStatus {
    return {
      running: this.serverProcess !== null && !this.serverProcess.killed,
      port: this.config.port,
      pid: this.serverProcess?.pid || null,
      uptime: this.startTime ? Date.now() - this.startTime.getTime() : 0,
      lastError: this.serverProcess?.stderr?.toString() || null
    };
  }

  onStatusChange(callback: (status: ServerStatus) => void): () => void {
    this.statusListeners.add(callback);
    return () => this.statusListeners.delete(callback);
  }

  private notifyStatus(): void {
    const status = this.status;
    this.statusListeners.forEach(callback => callback(status));
  }

  start(): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.serverProcess && !this.serverProcess.killed) {
        console.log('Server already running');
        resolve(true);
        return;
      }

      console.log(`🚀 Starting LocalHub Server on port ${this.config.port}...`);

      // Determine the server entry point based on environment
      let serverScript: string;
      
      if (this.config.environment === 'development') {
        // In development, use ts-node or the TypeScript file directly
        serverScript = path.resolve(__dirname, '../../../../packages/server/src/index.ts');
      } else {
        // In production, use the compiled JavaScript
        serverScript = path.resolve(__dirname, '../../../../packages/server/dist/index.js');
      }

      // Check if server file exists
      if (!fs.existsSync(serverScript)) {
        console.error(`❌ Server file not found: ${serverScript}`);
        resolve(false);
        return;
      }

      const env = {
        ...process.env,
        PORT: this.config.port.toString(),
        HOST: this.config.host,
        DATABASE_URL: this.config.databaseUrl,
        NODE_ENV: this.config.environment,
        SKIP_DB_INIT: 'true' // Skip DB init in child process
      };

      if (this.config.environment === 'development') {
        // Use ts-node for development
        this.serverProcess = spawn('npx', ['ts-node', serverScript], {
          env,
          stdio: ['pipe', 'pipe', 'pipe']
        });
      } else {
        // Use node for production
        this.serverProcess = spawn('node', [serverScript], {
          env,
          stdio: ['pipe', 'pipe', 'pipe']
        });
      }

      this.startTime = new Date();
      let ready = false;

      // Capture output
      this.serverProcess.stdout?.on('data', (data) => {
        const message = data.toString().trim();
        console.log(`[Server] ${message}`);
        
        // Check for server ready signal
        if (!ready && (message.includes('Server is running') || message.includes('LocalHub started'))) {
          ready = true;
          this.notifyStatus();
          resolve(true);
        }
      });

      this.serverProcess.stderr?.on('data', (data) => {
        console.error(`[Server Error] ${data.toString().trim()}`);
      });

      this.serverProcess.on('error', (err) => {
        console.error('❌ Server process error:', err);
        this.notifyStatus();
        resolve(false);
      });

      this.serverProcess.on('exit', (code) => {
        console.log(`[Server] Process exited with code ${code}`);
        this.serverProcess = null;
        this.startTime = null;
        this.notifyStatus();
      });

      // Timeout for server startup
      setTimeout(() => {
        if (!ready) {
          console.log('⏳ Waiting for server to start...');
        }
        // Don't resolve false here, wait for stdout signal
      }, 2000);
    });
  }

  stop(): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.serverProcess || this.serverProcess.killed) {
        console.log('Server not running');
        resolve(true);
        return;
      }

      console.log('🛑 Stopping LocalHub Server...');

      // Send SIGTERM for graceful shutdown
      this.serverProcess.kill('SIGTERM');

      // Wait for process to exit
      const timeout = setTimeout(() => {
        if (this.serverProcess && !this.serverProcess.killed) {
          console.log('⚠️ Force killing server...');
          this.serverProcess.kill('SIGKILL');
        }
      }, 5000);

      this.serverProcess.on('exit', () => {
        clearTimeout(timeout);
        this.serverProcess = null;
        this.startTime = null;
        this.notifyStatus();
        resolve(true);
      });
    });
  }

  restart(): Promise<boolean> {
    return this.stop().then(() => {
      // Small delay before restart
      return new Promise<boolean>((resolve) => {
        setTimeout(() => {
          this.start().then(resolve);
        }, 1000);
      });
    });
  }

  getLocalUrls(): { http: string; api: string } {
    const port = this.config.port;
    const localIp = this.getLocalIP();
    return {
      http: `http://localhost:${port}`,
      api: `http://localhost:${port}/api/v1`
    };
  }

  private getLocalIP(): string {
    try {
      const interfaces = os.networkInterfaces();
      for (const iface of Object.values(interfaces)) {
        for (const info of iface || []) {
          if (info.family === 'IPv4' && !info.internal) {
            return info.address;
          }
        }
      }
    } catch (error) {
      console.warn('Could not determine local IP:', error);
    }
    return 'localhost';
  }

  // Get server process for monitoring
  getProcess(): ChildProcess | null {
    return this.serverProcess;
  }
}

// Export singleton instance
export const serverManager = new ServerManager();
