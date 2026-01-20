import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import {
  ClockIcon,
  ShieldCheckIcon,
  BellIcon,
  ExclamationTriangleIcon,
  MapPinIcon,
} from 'react-native-heroicons/outline';
import { useAuthStore } from '../store/authStore';
import { usePendingCount } from '../store/offlineStore';
import { api } from '../services/api';
import socketService from '../services/socket';
import { Alert } from '@securitify/shared-types';

interface DashboardProps {
  navigation: {
    navigate: (screen: string) => void;
  };
}

export default function Dashboard({ navigation }: DashboardProps) {
  const { user, status, setStatus } = useAuthStore();
  const pendingCount = usePendingCount();
  const [recentAlerts, setRecentAlerts] = useState<Alert[]>([]);

  // Fetch dashboard data
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboardStats'],
    queryFn: api.getDashboardStats,
    staleTime: 60000, // 1 minute
  });

  // Fetch current shift
  const { data: shifts, isLoading: shiftsLoading } = useQuery({
    queryKey: ['currentShift'],
    queryFn: () => api.getMyShifts({ date: new Date().toISOString().split('T')[0] }),
    staleTime: 30000,
  });

  // Setup socket listener for real-time alerts
  useEffect(() => {
    const unsubscribe = socketService.on('alert:new' as keyof typeof socketService, (alert: Alert) => {
      setRecentAlerts((prev) => [alert, ...prev.slice(0, 4)]);
    });

    return () => unsubscribe();
  }, []);

  const currentShift = shifts?.find((s) => s.status === 'in_progress' || s.status === 'scheduled');
  const pendingIncidents = stats?.activeIncidents || 0;
  const pendingAlerts = stats?.pendingAlerts || 0;

  const handleStatusChange = async (newStatus: 'on_duty' | 'on_break' | 'off_duty') => {
    try {
      await setStatus(newStatus);
      socketService.sendStatusChange(newStatus);
    } catch (error) {
      console.error('Failed to update status:', error);
    }
  };

  if (statsLoading || shiftsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.userName}>{user?.firstName || 'Guard'}</Text>
        </View>
        {pendingCount > 0 && (
          <View style={styles.pendingBadge}>
            <Text style={styles.pendingText}>{pendingCount} pending</Text>
          </View>
        )}
      </View>

      {/* Status Toggle */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Status</Text>
        <View style={styles.statusContainer}>
          <TouchableOpacity
            style={[styles.statusButton, status === 'on_duty' && styles.statusButtonActive]}
            onPress={() => handleStatusChange('on_duty')}
          >
            <ShieldCheckIcon
              size={24}
              color={status === 'on_duty' ? '#FFFFFF' : '#64748B'}
            />
            <Text
              style={[
                styles.statusText,
                status === 'on_duty' && styles.statusTextActive,
              ]}
            >
              On Duty
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statusButton, status === 'on_break' && styles.statusButtonActive]}
            onPress={() => handleStatusChange('on_break')}
          >
            <ClockIcon
              size={24}
              color={status === 'on_break' ? '#FFFFFF' : '#64748B'}
            />
            <Text
              style={[
                styles.statusText,
                status === 'on_break' && styles.statusTextActive,
              ]}
            >
              On Break
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statusButton, status === 'off_duty' && styles.statusButtonActive]}
            onPress={() => handleStatusChange('off_duty')}
          >
            <Text
              style={[
                styles.statusText,
                status === 'off_duty' && styles.statusTextActive,
              ]}
            >
              Off Duty
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Current Shift */}
      {currentShift && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Current Shift</Text>
          <View style={styles.shiftCard}>
            <View style={styles.shiftHeader}>
              <MapPinIcon size={20} color="#3B82F6" />
              <Text style={styles.shiftLocation}>{currentShift.location?.name || 'Unknown Location'}</Text>
            </View>
            <View style={styles.shiftTime}>
              <ClockIcon size={16} color="#94A3B8" />
              <Text style={styles.shiftTimeText}>
                {currentShift.startTime} - {currentShift.endTime}
              </Text>
            </View>
            <View style={[styles.shiftStatus, { backgroundColor: currentShift.status === 'in_progress' ? '#22C55E20' : '#3B82F620' }]}>
              <Text style={[styles.shiftStatusText, { color: currentShift.status === 'in_progress' ? '#22C55E' : '#3B82F6' }]}>
                {currentShift.status === 'in_progress' ? 'Active' : 'Scheduled'}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Quick Stats */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#EF444420' }]}>
            <ExclamationTriangleIcon size={24} color="#EF4444" />
          </View>
          <Text style={styles.statValue}>{pendingIncidents}</Text>
          <Text style={styles.statLabel}>Active Incidents</Text>
        </View>

        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#F59E0B20' }]}>
            <BellIcon size={24} color="#F59E0B" />
          </View>
          <Text style={styles.statValue}>{pendingAlerts}</Text>
          <Text style={styles.statLabel}>Pending Alerts</Text>
        </View>

        <View style={styles.statCard}>
          <View style={[styles.statIcon, { backgroundColor: '#3B82F620' }]}>
            <ShieldCheckIcon size={24} color="#3B82F6" />
          </View>
          <Text style={styles.statValue}>{stats?.onDutyGuards || 0}</Text>
          <Text style={styles.statLabel}>Guards On Duty</Text>
        </View>
      </View>

      {/* Recent Alerts */}
      {recentAlerts.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Alerts</Text>
          {recentAlerts.slice(0, 3).map((alert) => (
            <View key={alert.id} style={styles.alertCard}>
              <View style={[styles.alertSeverity, { backgroundColor: alert.severity === 'critical' ? '#EF4444' : alert.severity === 'high' ? '#F59E0B' : '#3B82F6' }]} />
              <View style={styles.alertContent}>
                <Text style={styles.alertTitle}>{alert.title}</Text>
                <Text style={styles.alertTime}>
                  {new Date(alert.timestamp).toLocaleTimeString()}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => navigation.navigate('IncidentReport' as never)}
        >
          <ExclamationTriangleIcon size={24} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Report Incident</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F172A',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  greeting: {
    fontSize: 14,
    color: '#94A3B8',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  pendingBadge: {
    backgroundColor: '#F59E0B',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  pendingText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F8FAFC',
    marginBottom: 12,
  },
  statusContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  statusButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  statusButtonActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  statusTextActive: {
    color: '#FFFFFF',
  },
  shiftCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  shiftHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  shiftLocation: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  shiftTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  shiftTimeText: {
    fontSize: 14,
    color: '#94A3B8',
  },
  shiftStatus: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  shiftStatusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  statLabel: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  alertSeverity: {
    width: 4,
    height: 40,
    borderRadius: 2,
    marginRight: 12,
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  alertTime: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#EF4444',
    paddingVertical: 16,
    borderRadius: 12,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
