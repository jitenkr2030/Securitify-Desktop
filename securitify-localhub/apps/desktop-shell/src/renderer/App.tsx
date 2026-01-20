import React, { useEffect, useState, useCallback } from 'react';
import { useService } from './hooks/useService';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import GuardsManager from './components/GuardsManager';
import ShiftsManager from './components/ShiftsManager';
import AttendanceManager from './components/AttendanceManager';
import AlertsManager from './components/AlertsManager';
import IncidentsManager from './components/IncidentsManager';
import ReportsManager from './components/ReportsManager';
import SettingsManager from './components/SettingsManager';
import ServerStatus from './components/ServerStatus';
import WindowControls from './components/WindowControls';
import ConnectionIndicator from './components/ConnectionIndicator';
import SyncStatus from './components/SyncStatus';

type View = 'dashboard' | 'guards' | 'shifts' | 'attendance' | 'alerts' | 'incidents' | 'reports' | 'settings';

function App(): React.ReactElement {
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  
  const { 
    serverStatus, 
    serverUrl, 
    startServer, 
    stopServer,
    isConnected,
    lastSync,
    syncPending
  } = useService();

  useEffect(() => {
    const handleThemeChange = (_event: Electron.IpcRendererEvent, newTheme: string) => {
      setTheme(newTheme as 'light' | 'dark');
    };
    
    window.electronAPI.onThemeChanged(handleThemeChange);
    window.electronAPI.getTheme().then(setTheme);
  }, []);

  const renderView = useCallback((): React.ReactElement => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard />;
      case 'guards':
        return <GuardsManager />;
      case 'shifts':
        return <ShiftsManager />;
      case 'attendance':
        return <AttendanceManager />;
      case 'alerts':
        return <AlertsManager />;
      case 'incidents':
        return <IncidentsManager />;
      case 'reports':
        return <ReportsManager />;
      case 'settings':
        return <SettingsManager />;
      default:
        return <Dashboard />;
    }
  }, [currentView]);

  return (
    <div className={`app ${theme}`}>
      <WindowControls />
      
      <div className="app-container">
        <Sidebar 
          currentView={currentView}
          onViewChange={setCurrentView}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
        
        <main className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
          <header className="top-bar">
            <div className="top-bar-left">
              <h1 className="page-title">
                {currentView.charAt(0).toUpperCase() + currentView.slice(1)}
              </h1>
            </div>
            
            <div className="top-bar-right">
              <ConnectionIndicator 
                isConnected={isConnected}
                serverUrl={serverUrl}
              />
              <SyncStatus 
                lastSync={lastSync}
                pending={syncPending}
              />
              <ServerStatus 
                status={serverStatus}
                url={serverUrl}
                onStart={startServer}
                onStop={stopServer}
              />
            </div>
          </header>
          
          <div className="content-area">
            {renderView()}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
