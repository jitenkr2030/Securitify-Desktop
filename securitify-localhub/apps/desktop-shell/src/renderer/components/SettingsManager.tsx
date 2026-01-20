import React, { useState, useEffect } from 'react';
import { 
  Cog6ToothIcon, 
  UserCircleIcon,
  BellIcon,
  ShieldCheckIcon,
  CloudIcon,
  DiskIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';

interface Settings {
  notifications: {
    desktop: boolean;
    email: boolean;
    sound: boolean;
    alertSeverity: 'all' | 'high' | 'critical';
  };
  display: {
    theme: 'dark' | 'light' | 'system';
    language: string;
    compactMode: boolean;
  };
  security: {
    autoLock: number;
    requireAuth: boolean;
    sessionTimeout: number;
  };
  sync: {
    autoSync: boolean;
    syncInterval: number;
    lastSync: Date | null;
  };
}

export default function SettingsManager(): React.ReactElement {
  const [settings, setSettings] = useState<Settings>({
    notifications: {
      desktop: true,
      email: false,
      sound: true,
      alertSeverity: 'all',
    },
    display: {
      theme: 'dark',
      language: 'en',
      compactMode: false,
    },
    security: {
      autoLock: 15,
      requireAuth: true,
      sessionTimeout: 30,
    },
    sync: {
      autoSync: true,
      syncInterval: 5,
      lastSync: new Date(Date.now() - 3600000),
    },
  });
  
  const [activeTab, setActiveTab] = useState<string>('general');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleReset = () => {
    // Reset to defaults
    setSettings({
      notifications: {
        desktop: true,
        email: false,
        sound: true,
        alertSeverity: 'all',
      },
      display: {
        theme: 'dark',
        language: 'en',
        compactMode: false,
      },
      security: {
        autoLock: 15,
        requireAuth: true,
        sessionTimeout: 30,
      },
      sync: {
        autoSync: true,
        syncInterval: 5,
        lastSync: new Date(Date.now() - 3600000),
      },
    });
  };

  const tabs = [
    { id: 'general', label: 'General', icon: Cog6ToothIcon },
    { id: 'notifications', label: 'Notifications', icon: BellIcon },
    { id: 'display', label: 'Display', icon: UserCircleIcon },
    { id: 'security', label: 'Security', icon: ShieldCheckIcon },
    { id: 'sync', label: 'Sync & Backup', icon: CloudIcon },
  ];

  return (
    <div className="settings-manager">
      <div className="manager-header">
        <h2>Settings</h2>
        <div className="header-actions">
          <button className="btn-secondary" onClick={handleReset}>
            <ArrowPathIcon className="w-5 h-5" />
            <span>Reset to Defaults</span>
          </button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            <span>{saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      <div className="settings-container">
        <div className="settings-sidebar">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="settings-content">
          {activeTab === 'general' && (
            <div className="settings-section">
              <h3>General Settings</h3>
              
              <div className="setting-item">
                <div className="setting-info">
                  <label>Application Version</label>
                  <p className="setting-description">Securitify LocalHub v1.0.0</p>
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>Data Directory</label>
                  <p className="setting-description">Location of local database and files</p>
                </div>
                <div className="setting-control">
                  <button className="btn-secondary">Open Directory</button>
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>Export Data</label>
                  <p className="setting-description">Export all local data as backup</p>
                </div>
                <div className="setting-control">
                  <button className="btn-secondary">Export</button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="settings-section">
              <h3>Notification Preferences</h3>
              
              <div className="setting-item">
                <div className="setting-info">
                  <label>Desktop Notifications</label>
                  <p className="setting-description">Show notifications in system tray</p>
                </div>
                <div className="setting-control">
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={settings.notifications.desktop}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: { ...settings.notifications, desktop: e.target.checked }
                      })}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>Sound Alerts</label>
                  <p className="setting-description">Play sound for critical alerts</p>
                </div>
                <div className="setting-control">
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={settings.notifications.sound}
                      onChange={(e) => setSettings({
                        ...settings,
                        notifications: { ...settings.notifications, sound: e.target.checked }
                      })}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>Alert Severity Filter</label>
                  <p className="setting-description">Only notify for alerts above this severity</p>
                </div>
                <div className="setting-control">
                  <select
                    value={settings.notifications.alertSeverity}
                    onChange={(e) => setSettings({
                      ...settings,
                      notifications: { ...settings.notifications, alertSeverity: e.target.value as Settings['notifications']['alertSeverity'] }
                    })}
                  >
                    <option value="all">All Alerts</option>
                    <option value="high">High and Critical</option>
                    <option value="critical">Critical Only</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'display' && (
            <div className="settings-section">
              <h3>Display Settings</h3>
              
              <div className="setting-item">
                <div className="setting-info">
                  <label>Theme</label>
                  <p className="setting-description">Choose application theme</p>
                </div>
                <div className="setting-control">
                  <select
                    value={settings.display.theme}
                    onChange={(e) => setSettings({
                      ...settings,
                      display: { ...settings.display, theme: e.target.value as Settings['display']['theme'] }
                    })}
                  >
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                    <option value="system">System Default</option>
                  </select>
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>Language</label>
                  <p className="setting-description">Application language</p>
                </div>
                <div className="setting-control">
                  <select
                    value={settings.display.language}
                    onChange={(e) => setSettings({
                      ...settings,
                      display: { ...settings.display, language: e.target.value }
                    })}
                  >
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="de">German</option>
                  </select>
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>Compact Mode</label>
                  <p className="setting-description">Use condensed UI elements</p>
                </div>
                <div className="setting-control">
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={settings.display.compactMode}
                      onChange={(e) => setSettings({
                        ...settings,
                        display: { ...settings.display, compactMode: e.target.checked }
                      })}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="settings-section">
              <h3>Security Settings</h3>
              
              <div className="setting-item">
                <div className="setting-info">
                  <label>Require Authentication</label>
                  <p className="setting-description">Require password to access application</p>
                </div>
                <div className="setting-control">
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={settings.security.requireAuth}
                      onChange={(e) => setSettings({
                        ...settings,
                        security: { ...settings.security, requireAuth: e.target.checked }
                      })}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>Session Timeout</label>
                  <p className="setting-description">Auto-lock after inactivity (minutes)</p>
                </div>
                <div className="setting-control">
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={settings.security.autoLock}
                    onChange={(e) => setSettings({
                      ...settings,
                      security: { ...settings.security, autoLock: parseInt(e.target.value) }
                    })}
                    className="number-input"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'sync' && (
            <div className="settings-section">
              <h3>Sync & Backup</h3>
              
              <div className="setting-item">
                <div className="setting-info">
                  <label>Auto Sync</label>
                  <p className="setting-description">Automatically sync data with cloud</p>
                </div>
                <div className="setting-control">
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={settings.sync.autoSync}
                      onChange={(e) => setSettings({
                        ...settings,
                        sync: { ...settings.sync, autoSync: e.target.checked }
                      })}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>Sync Interval</label>
                  <p className="setting-description">How often to sync (minutes)</p>
                </div>
                <div className="setting-control">
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={settings.sync.syncInterval}
                    onChange={(e) => setSettings({
                      ...settings,
                      sync: { ...settings.sync, syncInterval: parseInt(e.target.value) }
                    })}
                    className="number-input"
                  />
                </div>
              </div>

              <div className="setting-item">
                <div className="setting-info">
                  <label>Last Sync</label>
                  <p className="setting-description">
                    {settings.sync.lastSync 
                      ? settings.sync.lastSync.toLocaleString() 
                      : 'Never'}
                  </p>
                </div>
                <div className="setting-control">
                  <button className="btn-secondary">Sync Now</button>
                </div>
              </div>

              <div className="danger-zone">
                <h4>
                  <ExclamationTriangleIcon className="w-5 h-5" />
                  Danger Zone
                </h4>
                <div className="danger-item">
                  <div className="danger-info">
                    <label>Clear Local Data</label>
                    <p>Remove all local database files and cache</p>
                  </div>
                  <button className="btn-danger">Clear Data</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
