import React, { useState, useEffect } from 'react';
import { 
  BellIcon, 
  ExclamationTriangleIcon, 
  CheckCircleIcon,
  XMarkIcon,
  FunnelIcon,
  MagnifyingGlassIcon
} from '@heroicons/react/24/outline';

interface Alert {
  id: string;
  type: 'security' | 'system' | 'maintenance' | 'access';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  location: string;
  timestamp: Date;
  acknowledged: boolean;
  acknowledgedBy?: string;
}

export default function AlertsManager(): React.ReactElement {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadAlerts();
  }, []);

  const loadAlerts = async () => {
    await new Promise(resolve => setTimeout(resolve, 600));
    setAlerts([
      {
        id: '1',
        type: 'security',
        severity: 'high',
        title: 'Unauthorized Access Attempt',
        message: 'Multiple failed access attempts at Gate B - Terminal 3',
        location: 'Gate B - Terminal 3',
        timestamp: new Date(Date.now() - 5 * 60000),
        acknowledged: false,
      },
      {
        id: '2',
        type: 'system',
        severity: 'medium',
        title: 'Camera Offline',
        message: 'Camera CAM-042 has been offline for 15 minutes',
        location: 'Parking Lot C',
        timestamp: new Date(Date.now() - 15 * 60000),
        acknowledged: false,
      },
      {
        id: '3',
        type: 'access',
        severity: 'low',
        title: 'After Hours Entry',
        message: 'Employee badge detected after closing hours',
        location: 'Employee Entrance',
        timestamp: new Date(Date.now() - 30 * 60000),
        acknowledged: true,
        acknowledgedBy: 'John Smith',
      },
      {
        id: '4',
        type: 'maintenance',
        severity: 'medium',
        title: 'Scheduled Maintenance Required',
        message: 'Access control system at Building A requires firmware update',
        location: 'Building A - Lobby',
        timestamp: new Date(Date.now() - 45 * 60000),
        acknowledged: false,
      },
      {
        id: '5',
        type: 'security',
        severity: 'critical',
        title: 'Motion Detection - Restricted Zone',
        message: 'Motion detected in highly restricted server room area',
        location: 'Data Center - Server Room',
        timestamp: new Date(Date.now() - 2 * 60000),
        acknowledged: false,
      },
    ]);
    setLoading(false);
  };

  const handleAcknowledge = (alertId: string) => {
    setAlerts(alerts.map(alert => 
      alert.id === alertId 
        ? { ...alert, acknowledged: true, acknowledgedBy: 'Current User' }
        : alert
    ));
  };

  const handleAcknowledgeAll = () => {
    setAlerts(alerts.map(alert => ({
      ...alert,
      acknowledged: true,
      acknowledgedBy: 'Current User',
    })));
  };

  const filteredAlerts = alerts.filter(alert => {
    const matchesSeverity = severityFilter === 'all' || alert.severity === severityFilter;
    const matchesType = typeFilter === 'all' || alert.type === typeFilter;
    const matchesSearch = 
      alert.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      alert.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
      alert.location.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSeverity && matchesType && matchesSearch;
  });

  const formatTime = (date: Date): string => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
    return date.toLocaleDateString();
  };

  const getSeverityColor = (severity: string): string => {
    const colors: Record<string, string> = {
      low: 'severity-low',
      medium: 'severity-medium',
      high: 'severity-high',
      critical: 'severity-critical',
    };
    return colors[severity] || 'severity-default';
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'security': return '🔒';
      case 'system': return '⚙️';
      case 'maintenance': return '🔧';
      case 'access': return '💳';
      default: return '🔔';
    }
  };

  const unacknowledgedCount = alerts.filter(a => !a.acknowledged).length;

  if (loading) {
    return (
      <div className="alerts-manager loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <span>Loading alerts...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="alerts-manager">
      <div className="manager-header">
        <div className="header-left">
          <h2>Alerts</h2>
          {unacknowledgedCount > 0 && (
            <span className="badge badge-warning">{unacknowledgedCount} unacknowledged</span>
          )}
        </div>
        <div className="header-actions">
          {unacknowledgedCount > 0 && (
            <button className="btn-secondary" onClick={handleAcknowledgeAll}>
              <CheckCircleIcon className="w-5 h-5" />
              <span>Acknowledge All</span>
            </button>
          )}
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <MagnifyingGlassIcon className="w-5 h-5" />
          <input
            type="text"
            placeholder="Search alerts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select 
          value={severityFilter} 
          onChange={(e) => setSeverityFilter(e.target.value)}
        >
          <option value="all">All Severity</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select 
          value={typeFilter} 
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">All Types</option>
          <option value="security">Security</option>
          <option value="system">System</option>
          <option value="maintenance">Maintenance</option>
          <option value="access">Access</option>
        </select>
      </div>

      <div className="alerts-list">
        {filteredAlerts.map((alert) => (
          <div key={alert.id} className={`alert-card ${alert.severity} ${alert.acknowledged ? 'acknowledged' : ''}`}>
            <div className="alert-header">
              <div className="alert-type">
                <span className="type-icon">{getTypeIcon(alert.type)}</span>
                <span className="type-label">{alert.type}</span>
              </div>
              <div className={`alert-severity ${getSeverityColor(alert.severity)}`}>
                {alert.severity}
              </div>
            </div>
            <div className="alert-body">
              <h4>{alert.title}</h4>
              <p>{alert.message}</p>
              <div className="alert-meta">
                <span className="alert-location">{alert.location}</span>
                <span className="alert-time">{formatTime(alert.timestamp)}</span>
              </div>
              {alert.acknowledged && (
                <div className="acknowledgment-info">
                  <CheckCircleIcon className="w-4 h-4" />
                  <span>Acknowledged by {alert.acknowledgedBy}</span>
                </div>
              )}
            </div>
            {!alert.acknowledged && (
              <div className="alert-actions">
                <button 
                  className="btn-acknowledge"
                  onClick={() => handleAcknowledge(alert.id)}
                >
                  <CheckCircleIcon className="w-4 h-4" />
                  <span>Acknowledge</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {filteredAlerts.length === 0 && (
        <div className="no-results">
          <BellIcon className="w-12 h-12" />
          <p>No alerts found</p>
        </div>
      )}
    </div>
  );
}
