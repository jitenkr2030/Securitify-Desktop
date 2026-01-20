import React, { useState, useEffect } from 'react';
import { PlayIcon, StopIcon, ArrowPathIcon } from '@heroicons/react/24/outline';

interface ServerStatusProps {
  status: 'running' | 'stopped' | 'starting' | 'stopping';
  url: string | null;
  onStart: () => Promise<void>;
  onStop: () => Promise<void>;
}

export default function ServerStatus({ status, url, onStart, onStop }: ServerStatusProps): React.ReactElement {
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleStart = async (): Promise<void> => {
    setIsLoading(true);
    try {
      await onStart();
    } finally {
      setIsLoading(false);
    }
  };

  const handleStop = async (): Promise<void> => {
    setIsLoading(true);
    try {
      await onStop();
    } finally {
      setIsLoading(false);
    }
  };

  const copyUrl = (): void => {
    if (url) {
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getStatusColor = (): string => {
    switch (status) {
      case 'running': return 'status-success';
      case 'stopped': return 'status-danger';
      case 'starting': 
      case 'stopping': return 'status-warning';
      default: return 'status-default';
    }
  };

  const getStatusText = (): string => {
    switch (status) {
      case 'running': return 'Running';
      case 'stopped': return 'Stopped';
      case 'starting': return 'Starting...';
      case 'stopping': return 'Stopping...';
      default: return 'Unknown';
    }
  };

  return (
    <div className="server-status">
      <div className={`status-indicator ${getStatusColor()}`}>
        <span className="status-dot"></span>
        <span className="status-text">{getStatusText()}</span>
      </div>
      
      {url && (
        <button 
          className="server-url-button"
          onClick={copyUrl}
          title="Click to copy server URL"
        >
          {copied ? 'Copied!' : url}
        </button>
      )}
      
      <div className="server-controls">
        {status === 'running' || status === 'stopped' ? (
          <button
            className={`control-button ${status === 'running' ? 'stop' : 'start'}`}
            onClick={status === 'running' ? handleStop : handleStart}
            disabled={isLoading}
          >
            {isLoading ? (
              <ArrowPathIcon className="w-4 h-4 animate-spin" />
            ) : status === 'running' ? (
              <StopIcon className="w-4 h-4" />
            ) : (
              <PlayIcon className="w-4 h-4" />
            )}
            <span>{status === 'running' ? 'Stop' : 'Start'}</span>
          </button>
        ) : (
          <button className="control-button loading" disabled>
            <ArrowPathIcon className="w-4 h-4 animate-spin" />
            <span>Please wait</span>
          </button>
        )}
      </div>
    </div>
  );
}
