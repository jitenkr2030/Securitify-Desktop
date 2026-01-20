import React from 'react';
import { ArrowPathIcon } from '@heroicons/react/24/outline';

interface SyncStatusProps {
  lastSync: Date | null;
  pending: number;
}

export default function SyncStatus({ lastSync, pending }: SyncStatusProps): React.ReactElement {
  const formatTime = (date: Date): string => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="sync-status" title="Data synchronization status">
      <ArrowPathIcon className={`w-5 h-5 ${pending > 0 ? 'syncing' : ''}`} />
      <div className="sync-info">
        {lastSync ? (
          <span className="sync-time">
            Last sync: {formatTime(lastSync)}
          </span>
        ) : (
          <span className="sync-time">Not synced</span>
        )}
        {pending > 0 && (
          <span className="pending-count">
            {pending} pending
          </span>
        )}
      </div>
    </div>
  );
}
