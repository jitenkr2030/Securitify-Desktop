import { useState, useEffect, useCallback, useRef } from 'react';

interface ServerStatus {
  running: 'running';
  stopped: 'stopped';
  starting: 'starting';
  stopping: 'stopping';
}

type ServerStatusType = ServerStatus[keyof ServerStatus];

export function useService() {
  const [serverStatus, setServerStatus] = useState<ServerStatusType>('stopped');
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [syncPending, setSyncPending] = useState(0);
  
  const checkIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef(0);

  const checkServerConnection = useCallback(async () => {
    if (!serverUrl) return;

    try {
      const response = await fetch(`${serverUrl}/api/v1/health`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(3000),
      });

      if (response.ok) {
        setIsConnected(true);
        reconnectAttemptsRef.current = 0;
      } else {
        setIsConnected(false);
      }
    } catch {
      setIsConnected(false);
    }
  }, [serverUrl]);

  const startServer = useCallback(async () => {
    try {
      setServerStatus('starting');
      const result = await window.electronAPI.serverStart();
      
      if (result.success) {
        setServerUrl(result.url);
        setServerStatus('running');
        setIsConnected(true);
        setLastSync(new Date());
      } else {
        setServerStatus('stopped');
        console.error('Failed to start server:', result.error);
      }
    } catch (error) {
      setServerStatus('stopped');
      console.error('Error starting server:', error);
    }
  }, []);

  const stopServer = useCallback(async () => {
    try {
      setServerStatus('stopping');
      await window.electronAPI.serverStop();
      setServerStatus('stopped');
      setIsConnected(false);
    } catch (error) {
      console.error('Error stopping server:', error);
      setServerStatus('running');
    }
  }, []);

  // Get initial server status
  useEffect(() => {
    const initServer = async () => {
      try {
        const status = await window.electronAPI.serverGetStatus();
        const url = await window.electronAPI.serverGetUrl();
        
        setServerStatus(status);
        setServerUrl(url);

        if (status === 'running' && url) {
          setIsConnected(true);
        }
      } catch (error) {
        console.error('Error getting server status:', error);
      }
    };

    initServer();
  }, []);

  // Periodic connection check when server is running
  useEffect(() => {
    if (serverStatus === 'running') {
      checkServerConnection();
      checkIntervalRef.current = setInterval(checkServerConnection, 10000);
    }

    return () => {
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, [serverStatus, serverUrl, checkServerConnection]);

  // Listen for server status changes
  useEffect(() => {
    const handleStatusChange = (_event: Electron.IpcRendererEvent, status: ServerStatusType, url: string | null) => {
      setServerStatus(status);
      setServerUrl(url);
      
      if (status === 'running') {
        setIsConnected(true);
        setLastSync(new Date());
      } else if (status === 'stopped') {
        setIsConnected(false);
      }
    };

    window.electronAPI.onServerStatusChanged(handleStatusChange);

    return () => {
      window.electronAPI.removeServerStatusChangedListener(handleStatusChange);
    };
  }, []);

  return {
    serverStatus,
    serverUrl,
    isConnected,
    lastSync,
    syncPending,
    startServer,
    stopServer,
  };
}
