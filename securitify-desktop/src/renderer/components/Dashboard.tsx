import React, { useState, useEffect } from 'react';
import { 
  UsersIcon, 
  CalendarDaysIcon, 
  BellIcon, 
  ExclamationTriangleIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  ClockIcon,
  CheckCircleIcon
} from '@heroicons/react/24/outline';

interface DashboardStats {
  totalGuards: number;
  activeGuards: number;
  todayShifts: number;
  pendingAlerts: number;
  openIncidents: number;
  completedTasks: number;
}

interface RecentActivity {
  id: string;
  type: 'alert' | 'incident' | 'checkin' | 'checkout';
  message: string;
  time: Date;
  severity?: 'low' | 'medium' | 'high' | 'critical';
}

export default function Dashboard(): React.ReactElement {
  const [stats, setStats] = useState<DashboardStats>({
    totalGuards: 0,
    activeGuards: 0,
    todayShifts: 0,
    pendingAlerts: 0,
    openIncidents: 0,
    completedTasks: 0,
  });
  
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate loading dashboard data
    const loadDashboardData = async () => {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setStats({
        totalGuards: 24,
        activeGuards: 18,
        todayShifts: 12,
        pendingAlerts: 5,
        openIncidents: 3,
        completedTasks: 156,
      });

      setRecentActivity([
        {
          id: '1',
          type: 'alert',
          message: 'Unauthorized access attempt at Gate B',
          time: new Date(Date.now() - 5 * 60000),
          severity: 'high',
        },
        {
          id: '2',
          type: 'checkin',
          message: 'John Smith checked in at HQ',
          time: new Date(Date.now() - 15 * 60000),
        },
        {
          id: '3',
          type: 'incident',
          message: 'Minor equipment damage reported',
          time: new Date(Date.now() - 30 * 60000),
          severity: 'low',
        },
        {
          id: '4',
          type: 'alert',
          message: 'Motion detected in restricted zone',
          time: new Date(Date.now() - 45 * 60000),
          severity: 'medium',
        },
        {
          id: '5',
          type: 'checkout',
          message: 'Sarah Johnson checked out from Zone 3',
          time: new Date(Date.now() - 60 * 60000),
        },
      ]);

      setLoading(false);
    };

    loadDashboardData();
  }, []);

  const formatTime = (date: Date): string => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 60) {
      return `${minutes}m ago`;
    } else if (minutes < 1440) {
      return `${Math.floor(minutes / 60)}h ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'alert': return BellIcon;
      case 'incident': return ExclamationTriangleIcon;
      case 'checkin': 
      case 'checkout': return CheckCircleIcon;
      default: return ClockIcon;
    }
  };

  const getSeverityColor = (severity?: string): string => {
    switch (severity) {
      case 'critical': return 'severity-critical';
      case 'high': return 'severity-high';
      case 'medium': return 'severity-medium';
      case 'low': return 'severity-low';
      default: return 'severity-default';
    }
  };

  if (loading) {
    return (
      <div className="dashboard loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <span>Loading dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h2>Security Operations Dashboard</h2>
        <p className="dashboard-date">{new Date().toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        })}</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon guards">
            <UsersIcon className="w-6 h-6" />
          </div>
          <div className="stat-content">
            <span className="stat-value">{stats.activeGuards}</span>
            <span className="stat-label">Active Guards</span>
            <span className="stat-total">of {stats.totalGuards} total</span>
          </div>
          <div className="stat-trend positive">
            <ArrowTrendingUpIcon className="w-4 h-4" />
            <span>12%</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon shifts">
            <CalendarDaysIcon className="w-6 h-6" />
          </div>
          <div className="stat-content">
            <span className="stat-value">{stats.todayShifts}</span>
            <span className="stat-label">Today's Shifts</span>
            <span className="stat-total">scheduled</span>
          </div>
          <div className="stat-trend neutral">
            <ClockIcon className="w-4 h-4" />
            <span>On track</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon alerts">
            <BellIcon className="w-6 h-6" />
          </div>
          <div className="stat-content">
            <span className="stat-value">{stats.pendingAlerts}</span>
            <span className="stat-label">Pending Alerts</span>
            <span className="stat-total">to review</span>
          </div>
          <div className="stat-trend negative">
            <ArrowTrendingDownIcon className="w-4 h-4" />
            <span>8%</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon incidents">
            <ExclamationTriangleIcon className="w-6 h-6" />
          </div>
          <div className="stat-content">
            <span className="stat-value">{stats.openIncidents}</span>
            <span className="stat-label">Open Incidents</span>
            <span className="stat-total">in progress</span>
          </div>
          <div className="stat-trend neutral">
            <ClockIcon className="w-4 h-4" />
            <span>3 critical</span>
          </div>
        </div>
      </div>

      <div className="dashboard-sections">
        <div className="dashboard-section recent-activity">
          <h3>Recent Activity</h3>
          <div className="activity-list">
            {recentActivity.map((activity) => {
              const Icon = getActivityIcon(activity.type);
              return (
                <div key={activity.id} className="activity-item">
                  <div className={`activity-icon ${activity.type} ${getSeverityColor(activity.severity)}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="activity-content">
                    <p className="activity-message">{activity.message}</p>
                    <span className="activity-time">{formatTime(activity.time)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="dashboard-section quick-actions">
          <h3>Quick Actions</h3>
          <div className="action-buttons">
            <button className="action-button primary">
              <UsersIcon className="w-5 h-5" />
              <span>Assign Guard</span>
            </button>
            <button className="action-button secondary">
              <BellIcon className="w-5 h-5" />
              <span>Create Alert</span>
            </button>
            <button className="action-button secondary">
              <ExclamationTriangleIcon className="w-5 h-5" />
              <span>Report Incident</span>
            </button>
            <button className="action-button secondary">
              <CalendarDaysIcon className="w-5 h-5" />
              <span>Schedule Shift</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
