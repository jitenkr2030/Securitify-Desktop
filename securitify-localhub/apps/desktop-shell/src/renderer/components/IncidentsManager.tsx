import React, { useState, useEffect } from 'react';
import { 
  ExclamationTriangleIcon, 
  DocumentTextIcon,
  MapPinIcon,
  UserIcon,
  CalendarIcon,
  PlusIcon,
  FunnelIcon
} from '@heroicons/react/24/outline';

interface Incident {
  id: string;
  title: string;
  description: string;
  type: 'theft' | 'vandalism' | 'assault' | 'suspicious' | 'accident' | 'other';
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'investigating' | 'resolved' | 'closed';
  location: string;
  reportedBy: string;
  assignedTo?: string;
  timestamp: Date;
  evidence: number;
}

export default function IncidentsManager(): React.ReactElement {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    loadIncidents();
  }, []);

  const loadIncidents = async () => {
    await new Promise(resolve => setTimeout(resolve, 600));
    setIncidents([
      {
        id: '1',
        title: 'Theft Attempt - Vehicle Break-in',
        description: 'Suspects attempted to break into parked vehicle in Lot B. Security intervened and suspects fled.',
        type: 'theft',
        severity: 'high',
        status: 'investigating',
        location: 'Parking Lot B',
        reportedBy: 'John Smith',
        assignedTo: 'Sarah Johnson',
        timestamp: new Date(Date.now() - 2 * 3600000),
        evidence: 3,
      },
      {
        id: '2',
        title: 'Vandalism - Property Damage',
        description: 'Graffiti discovered on exterior wall of Building C. Maintenance notified.',
        type: 'vandalism',
        severity: 'low',
        status: 'open',
        location: 'Building C - East Wall',
        reportedBy: 'Emily Davis',
        timestamp: new Date(Date.now() - 5 * 3600000),
        evidence: 1,
      },
      {
        id: '3',
        title: 'Suspicious Person Activity',
        description: 'Individual observed photographing security infrastructure. ID taken, individual left premises.',
        type: 'suspicious',
        severity: 'medium',
        status: 'resolved',
        location: 'Perimeter - North Gate',
        reportedBy: 'John Smith',
        assignedTo: 'Michael Brown',
        timestamp: new Date(Date.now() - 24 * 3600000),
        evidence: 2,
      },
      {
        id: '4',
        title: 'Slip and Fall Accident',
        description: 'Visitor slipped on wet floor in lobby. First aid administered, incident documented.',
        type: 'accident',
        severity: 'medium',
        status: 'closed',
        location: 'Building A - Main Lobby',
        reportedBy: 'Sarah Johnson',
        assignedTo: 'Emily Davis',
        timestamp: new Date(Date.now() - 48 * 3600000),
        evidence: 1,
      },
    ]);
    setLoading(false);
  };

  const handleStatusChange = (incidentId: string, newStatus: Incident['status']) => {
    setIncidents(incidents.map(incident =>
      incident.id === incidentId ? { ...incident, status: newStatus } : incident
    ));
  };

  const filteredIncidents = incidents.filter(incident => {
    const matchesStatus = statusFilter === 'all' || incident.status === statusFilter;
    const matchesType = typeFilter === 'all' || incident.type === typeFilter;
    return matchesStatus && matchesType;
  });

  const formatTime = (date: Date): string => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(hours / 24);
    
    if (hours < 1) return 'Less than an hour ago';
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const getSeverityBadge = (severity: string): string => {
    const badges: Record<string, string> = {
      low: 'badge-success',
      medium: 'badge-warning',
      high: 'badge-danger',
      critical: 'badge-critical',
    };
    return badges[severity] || 'badge-secondary';
  };

  const getStatusBadge = (status: string): string => {
    const badges: Record<string, string> = {
      open: 'badge-info',
      investigating: 'badge-warning',
      resolved: 'badge-success',
      closed: 'badge-secondary',
    };
    return badges[status] || 'badge-secondary';
  };

  const getTypeLabel = (type: string): string => {
    const labels: Record<string, string> = {
      theft: 'Theft',
      vandalism: 'Vandalism',
      assault: 'Assault',
      suspicious: 'Suspicious Activity',
      accident: 'Accident',
      other: 'Other',
    };
    return labels[type] || type;
  };

  const stats = {
    open: incidents.filter(i => i.status === 'open').length,
    investigating: incidents.filter(i => i.status === 'investigating').length,
    resolved: incidents.filter(i => i.status === 'resolved').length,
  };

  if (loading) {
    return (
      <div className="incidents-manager loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <span>Loading incidents...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="incidents-manager">
      <div className="manager-header">
        <h2>Incident Management</h2>
        <button className="btn-primary" onClick={() => setShowAddModal(true)}>
          <PlusIcon className="w-5 h-5" />
          <span>Report Incident</span>
        </button>
      </div>

      <div className="incidents-stats">
        <div className="stat-item">
          <span className="stat-number">{stats.open}</span>
          <span className="stat-label">Open</span>
        </div>
        <div className="stat-item">
          <span className="stat-number">{stats.investigating}</span>
          <span className="stat-label">Investigating</span>
        </div>
        <div className="stat-item">
          <span className="stat-number">{stats.resolved}</span>
          <span className="stat-label">Resolved</span>
        </div>
      </div>

      <div className="filters-bar">
        <select 
          value={statusFilter} 
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Status</option>
          <option value="open">Open</option>
          <option value="investigating">Investigating</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select 
          value={typeFilter} 
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">All Types</option>
          <option value="theft">Theft</option>
          <option value="vandalism">Vandalism</option>
          <option value="suspicious">Suspicious</option>
          <option value="accident">Accident</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div className="incidents-list">
        {filteredIncidents.map((incident) => (
          <div key={incident.id} className={`incident-card ${incident.severity}`}>
            <div className="incident-header">
              <div className="incident-type">
                <ExclamationTriangleIcon className="w-5 h-5" />
                <span>{getTypeLabel(incident.type)}</span>
              </div>
              <div className="incident-badges">
                <span className={`badge ${getSeverityBadge(incident.severity)}`}>
                  {incident.severity}
                </span>
                <span className={`badge ${getStatusBadge(incident.status)}`}>
                  {incident.status}
                </span>
              </div>
            </div>
            
            <div className="incident-body">
              <h4>{incident.title}</h4>
              <p>{incident.description}</p>
              
              <div className="incident-meta">
                <div className="meta-item">
                  <MapPinIcon className="w-4 h-4" />
                  <span>{incident.location}</span>
                </div>
                <div className="meta-item">
                  <UserIcon className="w-4 h-4" />
                  <span>{incident.reportedBy}</span>
                </div>
                <div className="meta-item">
                  <CalendarIcon className="w-4 h-4" />
                  <span>{formatTime(incident.timestamp)}</span>
                </div>
                <div className="meta-item">
                  <DocumentTextIcon className="w-4 h-4" />
                  <span>{incident.evidence} evidence files</span>
                </div>
              </div>

              {incident.assignedTo && (
                <div className="assigned-to">
                  <span className="label">Assigned to:</span>
                  <span className="value">{incident.assignedTo}</span>
                </div>
              )}
            </div>

            <div className="incident-actions">
              <select
                value={incident.status}
                onChange={(e) => handleStatusChange(incident.id, e.target.value as Incident['status'])}
                className="status-select"
              >
                <option value="open">Open</option>
                <option value="investigating">Investigating</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
              <button className="btn-secondary">View Details</button>
            </div>
          </div>
        ))}
      </div>

      {filteredIncidents.length === 0 && (
        <div className="no-results">
          <ExclamationTriangleIcon className="w-12 h-12" />
          <p>No incidents found</p>
        </div>
      )}
    </div>
  );
}
