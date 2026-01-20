import React, { useState, useEffect } from 'react';
import { 
  PlusIcon, 
  CalendarDaysIcon, 
  ClockIcon, 
  MapPinIcon,
  UserGroupIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from '@heroicons/react/24/outline';

interface Shift {
  id: string;
  guardId: string;
  guardName: string;
  location: string;
  startTime: string;
  endTime: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  type: 'day' | 'night' | 'swing';
}

export default function ShiftsManager(): React.ReactElement {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    const loadShifts = async () => {
      await new Promise(resolve => setTimeout(resolve, 600));
      setShifts([
        {
          id: '1',
          guardId: '1',
          guardName: 'John Smith',
          location: 'Headquarters',
          startTime: '06:00',
          endTime: '14:00',
          status: 'in_progress',
          type: 'day',
        },
        {
          id: '2',
          guardId: '2',
          guardName: 'Sarah Johnson',
          location: 'Shopping Mall',
          startTime: '14:00',
          endTime: '22:00',
          status: 'scheduled',
          type: 'swing',
        },
        {
          id: '3',
          guardId: '4',
          guardName: 'Emily Davis',
          location: 'Corporate Campus',
          startTime: '22:00',
          endTime: '06:00',
          status: 'scheduled',
          type: 'night',
        },
        {
          id: '4',
          guardId: '3',
          guardName: 'Michael Brown',
          location: 'Industrial Park',
          startTime: '06:00',
          endTime: '14:00',
          status: 'completed',
          type: 'day',
        },
      ]);
      setLoading(false);
    };
    loadShifts();
  }, [currentDate]);

  const navigateDate = (direction: 'prev' | 'next'): void => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1));
    setCurrentDate(newDate);
  };

  const getStatusBadge = (status: string): string => {
    const badges: Record<string, string> = {
      scheduled: 'badge-info',
      in_progress: 'badge-success',
      completed: 'badge-secondary',
      cancelled: 'badge-danger',
    };
    return badges[status] || 'badge-secondary';
  };

  const getShiftTypeIcon = (type: string) => {
    switch (type) {
      case 'day': return '☀️';
      case 'night': return '🌙';
      case 'swing': return '🌅';
      default: return '📅';
    }
  };

  if (loading) {
    return (
      <div className="shifts-manager loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <span>Loading shifts...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="shifts-manager">
      <div className="manager-header">
        <h2>Shifts Management</h2>
        <button className="btn-primary" onClick={() => setShowAddModal(true)}>
          <PlusIcon className="w-5 h-5" />
          <span>Schedule Shift</span>
        </button>
      </div>

      <div className="calendar-nav">
        <button className="nav-btn" onClick={() => navigateDate('prev')}>
          <ChevronLeftIcon className="w-5 h-5" />
        </button>
        <div className="current-date">
          <CalendarDaysIcon className="w-5 h-5" />
          <span>{currentDate.toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}</span>
        </div>
        <button className="nav-btn" onClick={() => navigateDate('next')}>
          <ChevronRightIcon className="w-5 h-5" />
        </button>
      </div>

      <div className="shifts-timeline">
        <div className="timeline-header">
          <span className="time-label">Time</span>
          <span className="shifts-label">Shifts</span>
        </div>
        <div className="timeline-body">
          {shifts.map((shift) => (
            <div key={shift.id} className={`shift-card ${shift.status}`}>
              <div className="shift-time">
                <ClockIcon className="w-4 h-4" />
                <span>{shift.startTime} - {shift.endTime}</span>
              </div>
              <div className="shift-info">
                <div className="shift-type">
                  <span className="type-icon">{getShiftTypeIcon(shift.type)}</span>
                  <span className="type-label">{shift.type} shift</span>
                </div>
                <h4>{shift.guardName}</h4>
                <div className="shift-location">
                  <MapPinIcon className="w-4 h-4" />
                  <span>{shift.location}</span>
                </div>
                <div className="shift-status">
                  <span className={`badge ${getStatusBadge(shift.status)}`}>
                    {shift.status.replace('_', ' ')}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="shifts-summary">
        <div className="summary-item">
          <UserGroupIcon className="w-5 h-5" />
          <span>{shifts.length} total shifts</span>
        </div>
        <div className="summary-item">
          <span className="dot active"></span>
          <span>{shifts.filter(s => s.status === 'in_progress').length} in progress</span>
        </div>
        <div className="summary-item">
          <span className="dot scheduled"></span>
          <span>{shifts.filter(s => s.status === 'scheduled').length} scheduled</span>
        </div>
      </div>
    </div>
  );
}
