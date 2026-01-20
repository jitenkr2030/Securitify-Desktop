import React from 'react';
import { 
  HomeIcon, 
  UsersIcon, 
  CalendarDaysIcon, 
  ClockIcon, 
  BellIcon, 
  ExclamationTriangleIcon, 
  DocumentChartBarIcon, 
  Cog6ToothIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ShieldCheckIcon
} from '@heroicons/react/24/outline';

interface SidebarProps {
  currentView: string;
  onViewChange: (view: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: HomeIcon },
  { id: 'guards', label: 'Guards', icon: UsersIcon },
  { id: 'shifts', label: 'Shifts', icon: CalendarDaysIcon },
  { id: 'attendance', label: 'Attendance', icon: ClockIcon },
  { id: 'alerts', label: 'Alerts', icon: BellIcon },
  { id: 'incidents', label: 'Incidents', icon: ExclamationTriangleIcon },
  { id: 'reports', label: 'Reports', icon: DocumentChartBarIcon },
  { id: 'settings', label: 'Settings', icon: Cog6ToothIcon },
];

export default function Sidebar({ currentView, onViewChange, collapsed, onToggleCollapse }: SidebarProps): React.ReactElement {
  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="logo-container">
          <ShieldCheckIcon className="logo-icon" />
          {!collapsed && <span className="logo-text">Securitify</span>}
        </div>
        <button 
          className="collapse-button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRightIcon className="w-5 h-5" /> : <ChevronLeftIcon className="w-5 h-5" />}
        </button>
      </div>
      
      <nav className="sidebar-nav">
        <ul className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            
            return (
              <li key={item.id} className="nav-item">
                <button
                  className={`nav-button ${isActive ? 'active' : ''}`}
                  onClick={() => onViewChange(item.id)}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon className="nav-icon" />
                  {!collapsed && <span className="nav-label">{item.label}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      
      <div className="sidebar-footer">
        {!collapsed && (
          <div className="version-info">
            <span className="version">v1.0.0</span>
            <span className="build">LocalHub</span>
          </div>
        )}
      </div>
    </aside>
  );
}
