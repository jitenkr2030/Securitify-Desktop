import React from 'react';
import { CloudIcon, SignalIcon } from '@heroicons/react/24/outline';

interface ConnectionIndicatorProps {
  isConnected: boolean;
  serverUrl: string | null;
}

export default function ConnectionIndicator({ isConnected, serverUrl }: ConnectionIndicatorProps): React.ReactElement {
  return (
    <div className="connection-indicator" title={isConnected ? 'Connected to local server' : 'Disconnected'}>
      <SignalIcon 
        className={`w-5 h-5 ${isConnected ? 'connected' : 'disconnected'}`}
      />
      {serverUrl && (
        <span className="connection-info">
          {isConnected ? 'Online' : 'Offline'}
        </span>
      )}
    </div>
  );
}
