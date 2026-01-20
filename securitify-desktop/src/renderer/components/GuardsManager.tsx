import React, { useState, useEffect } from 'react';
import { 
  PlusIcon, 
  MagnifyingGlassIcon, 
  PencilIcon, 
  TrashIcon,
  PhoneIcon,
  EnvelopeIcon,
  MapPinIcon,
  UserCircleIcon
} from '@heroicons/react/24/outline';

interface Guard {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  status: 'active' | 'inactive' | 'on_leave' | 'suspended';
  assignedLocation: string;
  certificationExpiry: string;
  hireDate: string;
  avatar?: string;
}

export default function GuardsManager(): React.ReactElement {
  const [guards, setGuards] = useState<Guard[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedGuard, setSelectedGuard] = useState<Guard | null>(null);

  useEffect(() => {
    const loadGuards = async () => {
      await new Promise(resolve => setTimeout(resolve, 800));
      setGuards([
        {
          id: '1',
          firstName: 'John',
          lastName: 'Smith',
          email: 'john.smith@securitify.com',
          phone: '+1 (555) 123-4567',
          status: 'active',
          assignedLocation: 'Headquarters',
          certificationExpiry: '2025-06-15',
          hireDate: '2023-01-15',
        },
        {
          id: '2',
          firstName: 'Sarah',
          lastName: 'Johnson',
          email: 'sarah.johnson@securitify.com',
          phone: '+1 (555) 234-5678',
          status: 'active',
          assignedLocation: 'Shopping Mall',
          certificationExpiry: '2025-08-20',
          hireDate: '2023-03-22',
        },
        {
          id: '3',
          firstName: 'Michael',
          lastName: 'Brown',
          email: 'michael.brown@securitify.com',
          phone: '+1 (555) 345-6789',
          status: 'on_leave',
          assignedLocation: 'Industrial Park',
          certificationExpiry: '2025-04-10',
          hireDate: '2022-11-08',
        },
        {
          id: '4',
          firstName: 'Emily',
          lastName: 'Davis',
          email: 'emily.davis@securitify.com',
          phone: '+1 (555) 456-7890',
          status: 'active',
          assignedLocation: 'Corporate Campus',
          certificationExpiry: '2025-09-30',
          hireDate: '2023-06-14',
        },
        {
          id: '5',
          firstName: 'David',
          lastName: 'Wilson',
          email: 'david.wilson@securitify.com',
          phone: '+1 (555) 567-8901',
          status: 'inactive',
          assignedLocation: 'None',
          certificationExpiry: '2025-01-05',
          hireDate: '2022-07-19',
        },
      ]);
      setLoading(false);
    };
    loadGuards();
  }, []);

  const filteredGuards = guards.filter(guard => {
    const matchesSearch = 
      `${guard.firstName} ${guard.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      guard.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || guard.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string): React.ReactElement => {
    const statusClasses: Record<string, string> = {
      active: 'badge-success',
      inactive: 'badge-secondary',
      on_leave: 'badge-warning',
      suspended: 'badge-danger',
    };
    return (
      <span className={`badge ${statusClasses[status] || 'badge-secondary'}`}>
        {status.replace('_', ' ')}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="guards-manager loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <span>Loading guards...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="guards-manager">
      <div className="manager-header">
        <h2>Guards Management</h2>
        <button className="btn-primary" onClick={() => setShowAddModal(true)}>
          <PlusIcon className="w-5 h-5" />
          <span>Add Guard</span>
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <MagnifyingGlassIcon className="w-5 h-5" />
          <input
            type="text"
            placeholder="Search guards..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select 
          value={statusFilter} 
          onChange={(e) => setStatusFilter(e.target.value)}
          className="status-filter"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="on_leave">On Leave</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="guards-grid">
        {filteredGuards.map((guard) => (
          <div key={guard.id} className="guard-card">
            <div className="guard-header">
              <div className="guard-avatar">
                <UserCircleIcon className="w-12 h-12" />
              </div>
              <div className="guard-info">
                <h3>{guard.firstName} {guard.lastName}</h3>
                {getStatusBadge(guard.status)}
              </div>
            </div>
            <div className="guard-details">
              <div className="detail-item">
                <EnvelopeIcon className="w-4 h-4" />
                <span>{guard.email}</span>
              </div>
              <div className="detail-item">
                <PhoneIcon className="w-4 h-4" />
                <span>{guard.phone}</span>
              </div>
              <div className="detail-item">
                <MapPinIcon className="w-4 h-4" />
                <span>{guard.assignedLocation}</span>
              </div>
            </div>
            <div className="guard-actions">
              <button 
                className="action-btn view"
                onClick={() => setSelectedGuard(guard)}
              >
                View Details
              </button>
              <button className="action-btn edit">
                <PencilIcon className="w-4 h-4" />
              </button>
              <button className="action-btn delete">
                <TrashIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredGuards.length === 0 && (
        <div className="no-results">
          <p>No guards found matching your criteria</p>
        </div>
      )}
    </div>
  );
}
