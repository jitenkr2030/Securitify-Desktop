import React, { useState, useEffect } from 'react';
import { 
  DocumentChartBarIcon, 
  DocumentTextIcon,
  ArrowDownTrayIcon,
  EyeIcon,
  CalendarIcon,
  FunnelIcon
} from '@heroicons/react/24/outline';

interface Report string;
  title {
  id:: string;
  type: 'daily' | 'weekly' | 'monthly' | 'incident' | 'attendance' | 'custom';
  period: string;
  generatedAt: Date;
  generatedBy: string;
  size: string;
  status: 'ready' | 'generating' | 'failed';
}

export default function ReportsManager(): React.ReactElement {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [generating, setGenerating] = useState<string | null>(null);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    await new Promise(resolve => setTimeout(resolve, 600));
    setReports([
      {
        id: '1',
        title: 'Daily Security Report - Jan 19, 2026',
        type: 'daily',
        period: 'Jan 19, 2026',
        generatedAt: new Date(Date.now() - 2 * 3600000),
        generatedBy: 'System',
        size: '245 KB',
        status: 'ready',
      },
      {
        id: '2',
        title: 'Weekly Operations Summary',
        type: 'weekly',
        period: 'Jan 13 - Jan 19, 2026',
        generatedAt: new Date(Date.now() - 24 * 3600000),
        generatedBy: 'System',
        size: '1.2 MB',
        status: 'ready',
      },
      {
        id: '3',
        title: 'Monthly Incident Analysis - December 2025',
        type: 'monthly',
        period: 'December 2025',
        generatedAt: new Date(Date.now() - 7 * 24 * 3600000),
        generatedBy: 'Admin',
        size: '3.4 MB',
        status: 'ready',
      },
      {
        id: '4',
        title: 'Attendance Summary Report',
        type: 'attendance',
        period: 'Jan 1 - Jan 19, 2026',
        generatedAt: new Date(Date.now() - 12 * 3600000),
        generatedBy: 'HR System',
        size: '890 KB',
        status: 'ready',
      },
      {
        id: '5',
        title: 'Incident Investigation Report #2026-001',
        type: 'incident',
        period: 'Jan 15, 2026',
        generatedAt: new Date(Date.now() - 3 * 24 * 3600000),
        generatedBy: 'Sarah Johnson',
        size: '456 KB',
        status: 'ready',
      },
    ]);
    setLoading(false);
  };

  const handleGenerateReport = async (reportType: string) => {
    setGenerating(reportType);
    await new Promise(resolve => setTimeout(resolve, 2000));
    setGenerating(null);
    // In a real app, this would generate the report and add it to the list
  };

  const handleDownload = (reportId: string) => {
    console.log('Downloading report:', reportId);
    // In a real app, this would trigger a download
  };

  const handleView = (reportId: string) => {
    console.log('Viewing report:', reportId);
    // In a real app, this would open a viewer
  };

  const filteredReports = reports.filter(report => 
    typeFilter === 'all' || report.type === typeFilter
  );

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getTypeBadge = (type: string): string => {
    const badges: Record<string, string> = {
      daily: 'badge-info',
      weekly: 'badge-success',
      monthly: 'badge-warning',
      incident: 'badge-danger',
      attendance: 'badge-secondary',
      custom: 'badge-primary',
    };
    return badges[type] || 'badge-secondary';
  };

  const getTypeLabel = (type: string): string => {
    const labels: Record<string, string> = {
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
      incident: 'Incident',
      attendance: 'Attendance',
      custom: 'Custom',
    };
    return labels[type] || type;
  };

  if (loading) {
    return (
      <div className="reports-manager loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <span>Loading reports...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="reports-manager">
      <div className="manager-header">
        <h2>Reports</h2>
        <div className="header-actions">
          <button 
            className="btn-primary" 
            onClick={() => handleGenerateReport('daily')}
            disabled={generating !== null}
          >
            <DocumentChartBarIcon className="w-5 h-5" />
            <span>{generating === 'daily' ? 'Generating...' : 'Generate Report'}</span>
          </button>
        </div>
      </div>

      <div className="report-templates">
        <h3>Quick Generate</h3>
        <div className="templates-grid">
          <button 
            className="template-card"
            onClick={() => handleGenerateReport('daily')}
            disabled={generating !== null}
          >
            <DocumentTextIcon className="w-8 h-8" />
            <span className="template-name">Daily Report</span>
            <span className="template-desc">Today's security summary</span>
          </button>
          <button 
            className="template-card"
            onClick={() => handleGenerateReport('weekly')}
            disabled={generating !== null}
          >
            <DocumentChartBarIcon className="w-8 h-8" />
            <span className="template-name">Weekly Summary</span>
            <span className="template-desc">Last 7 days overview</span>
          </button>
          <button 
            className="template-card"
            onClick={() => handleGenerateReport('attendance')}
            disabled={generating !== null}
          >
            <CalendarIcon className="w-8 h-8" />
            <span className="template-name">Attendance Report</span>
            <span className="template-desc">Staff attendance details</span>
          </button>
          <button 
            className="template-card"
            onClick={() => handleGenerateReport('incident')}
            disabled={generating !== null}
          >
            <DocumentTextIcon className="w-8 h-8" />
            <span className="template-name">Incident Report</span>
            <span className="template-desc">Security incidents summary</span>
          </button>
        </div>
      </div>

      <div className="filters-bar">
        <select 
          value={typeFilter} 
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">All Types</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="incident">Incident</option>
          <option value="attendance">Attendance</option>
          <option value="custom">Custom</option>
        </select>
      </div>

      <div className="reports-list">
        <table>
          <thead>
            <tr>
              <th>Report Title</th>
              <th>Type</th>
              <th>Period</th>
              <th>Generated</th>
              <th>Size</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredReports.map((report) => (
              <tr key={report.id}>
                <td className="report-title">
                  <DocumentTextIcon className="w-5 h-5" />
                  <span>{report.title}</span>
                </td>
                <td>
                  <span className={`badge ${getTypeBadge(report.type)}`}>
                    {getTypeLabel(report.type)}
                  </span>
                </td>
                <td className="report-period">{report.period}</td>
                <td className="report-date">
                  <div>
                    <span>{formatDate(report.generatedAt)}</span>
                    <span className="generated-by">by {report.generatedBy}</span>
                  </div>
                </td>
                <td className="report-size">{report.size}</td>
                <td className="report-actions">
                  <button 
                    className="action-btn view" 
                    onClick={() => handleView(report.id)}
                    title="View"
                  >
                    <EyeIcon className="w-4 h-4" />
                  </button>
                  <button 
                    className="action-btn download" 
                    onClick={() => handleDownload(report.id)}
                    title="Download"
                  >
                    <ArrowDownTrayIcon className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredReports.length === 0 && (
        <div className="no-results">
          <DocumentTextIcon className="w-12 h-12" />
          <p>No reports found</p>
        </div>
      )}
    </div>
  );
}
