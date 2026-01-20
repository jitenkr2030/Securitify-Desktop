import React, { useState, useEffect } from 'react';
import { 
  ClockIcon, 
  CheckCircleIcon, 
  XCircleIcon,
  CalendarIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline';

interface AttendanceRecord {
  id: string;
  guardId: string;
  guardName: string;
  date: string;
  checkIn: string;
  checkOut: string | null;
  status: 'present' | 'absent' | 'late' | 'early_departure' | 'pending';
  location: string;
  notes?: string;
}

export default function AttendanceManager(): React.ReactElement {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadAttendanceData();
  }, [selectedDate]);

  const loadAttendanceData = async () => {
    await new Promise(resolve => setTimeout(resolve, 600));
    setRecords([
      {
        id: '1',
        guardId: '1',
        guardName: 'John Smith',
        date: selectedDate,
        checkIn: '05:58',
        checkOut: '14:05',
        status: 'present',
        location: 'Headquarters - Gate A',
      },
      {
        id: '2',
        guardId: '2',
        guardName: 'Sarah Johnson',
        date: selectedDate,
        checkIn: '14:15',
        checkOut: '22:00',
        status: 'late',
        location: 'Shopping Mall - Main Entrance',
        notes: 'Traffic delay',
      },
      {
        id: '3',
        guardId: '4',
        guardName: 'Emily Davis',
        date: selectedDate,
        checkIn: '21:55',
        checkOut: null,
        status: 'present',
        location: 'Corporate Campus - Security Office',
      },
      {
        id: '4',
        guardId: '3',
        guardName: 'Michael Brown',
        date: selectedDate,
        checkIn: null,
        checkOut: null,
        status: 'absent',
        location: 'Industrial Park',
        notes: 'On approved leave',
      },
    ]);
    setLoading(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAttendanceData();
    setRefreshing(false);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'present': return <CheckCircleIcon className="w-5 h-5 text-green-500" />;
      case 'absent': return <XCircleIcon className="w-5 h-5 text-red-500" />;
      case 'late': return <ClockIcon className="w-5 h-5 text-yellow-500" />;
      default: return <ClockIcon className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string): string => {
    const badges: Record<string, string> = {
      present: 'badge-success',
      absent: 'badge-danger',
      late: 'badge-warning',
      early_departure: 'badge-info',
      pending: 'badge-secondary',
    };
    return badges[status] || 'badge-secondary';
  };

  const stats = {
    present: records.filter(r => r.status === 'present').length,
    absent: records.filter(r => r.status === 'absent').length,
    late: records.filter(r => r.status === 'late').length,
    pending: records.filter(r => r.status === 'pending').length,
  };

  if (loading) {
    return (
      <div className="attendance-manager loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <span>Loading attendance...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="attendance-manager">
      <div className="manager-header">
        <h2>Attendance Tracking</h2>
        <div className="header-actions">
          <div className="date-picker">
            <CalendarIcon className="w-5 h-5" />
            <input 
              type="date" 
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
          <button className="btn-secondary" onClick={handleRefresh} disabled={refreshing}>
            <ArrowPathIcon className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="attendance-stats">
        <div className="stat-card">
          <CheckCircleIcon className="w-6 h-6 text-green-500" />
          <div className="stat-info">
            <span className="stat-value">{stats.present}</span>
            <span className="stat-label">Present</span>
          </div>
        </div>
        <div className="stat-card">
          <XCircleIcon className="w-6 h-6 text-red-500" />
          <div className="stat-info">
            <span className="stat-value">{stats.absent}</span>
            <span className="stat-label">Absent</span>
          </div>
        </div>
        <div className="stat-card">
          <ClockIcon className="w-6 h-6 text-yellow-500" />
          <div className="stat-info">
            <span className="stat-value">{stats.late}</span>
            <span className="stat-label">Late</span>
          </div>
        </div>
        <div className="stat-card">
          <ClockIcon className="w-6 h-6 text-gray-500" />
          <div className="stat-info">
            <span className="stat-value">{stats.pending}</span>
            <span className="stat-label">Pending</span>
          </div>
        </div>
      </div>

      <div className="attendance-table">
        <table>
          <thead>
            <tr>
              <th>Guard</th>
              <th>Check In</th>
              <th>Check Out</th>
              <th>Location</th>
              <th>Status</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.id}>
                <td className="guard-name">{record.guardName}</td>
                <td className="check-time">{record.checkIn || '-'}</td>
                <td className="check-time">{record.checkOut || '-'}</td>
                <td className="location">{record.location}</td>
                <td>
                  <span className={`badge ${getStatusBadge(record.status)}`}>
                    {getStatusIcon(record.status)}
                    <span>{record.status.replace('_', ' ')}</span>
                  </span>
                </td>
                <td className="notes">{record.notes || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {records.length === 0 && (
        <div className="no-results">
          <p>No attendance records found for this date</p>
        </div>
      )}
    </div>
  );
}
