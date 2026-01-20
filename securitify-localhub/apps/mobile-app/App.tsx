import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { MMKV } from 'react-native-mmkv';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState, createContext, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';

// Initialize MMKV storage
export const storage = new MMKV({
  id: 'securitify-storage',
  encryptionKey: 'securitify-secure-key',
});

// Create Query Client with persistence
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24, // 24 hours
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 3,
      networkMode: 'offlineFirst',
    },
  },
});

// Navigation types
type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  IncidentReport: undefined;
};

// Context for offline status
interface AppContextType {
  isOnline: boolean;
  isLoading: boolean;
}

const AppContext = createContext<AppContextType>({
  isOnline: true,
  isLoading: true,
});

export const useApp = () => useContext(AppContext);

// Tab Navigator
const Tab = createMaterialTopTabNavigator<RootStackParamList>();

// Placeholder screens (to be implemented)
function DashboardScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Dashboard</Text>
      <Text style={styles.subtitle}>Your shift overview</Text>
    </View>
  );
}

function ShiftsScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>My Shifts</Text>
      <Text style={styles.subtitle}>View your schedule</Text>
    </View>
  );
}

function IncidentsScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Report Incident</Text>
      <Text style={styles.subtitle}>Submit security incidents</Text>
    </View>
  );
}

function ProfileScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Profile</Text>
      <Text style={styles.subtitle}>Manage your account</Text>
    </View>
  );
}

// Main Tab Navigator
function MainNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: '#3B82F6',
        tabBarInactiveTintColor: '#64748B',
        tabBarLabelStyle: styles.tabLabel,
        tabBarIndicatorStyle: styles.tabIndicator,
      }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Shifts" component={ShiftsScreen} />
      <Tab.Screen name="IncidentReport" component={IncidentsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

// Auth Screen Placeholder
function AuthScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Securitify</Text>
      <Text style={styles.subtitle}>Sign in to continue</Text>
      <TouchableOpacity style={styles.button}>
        <Text style={styles.buttonText}>Login</Text>
      </TouchableOpacity>
    </View>
  );
}

// Main App Component
export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check authentication status
    const checkAuth = async () => {
      try {
        const token = await storage.getStringAsync('auth_token');
        setIsAuthenticated(!!token);
      } catch (error) {
        console.error('Auth check failed:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();

    // Subscribe to network status changes
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected ?? true);
    });

    return () => unsubscribe();
  }, []);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading Securitify...</Text>
      </View>
    );
  }

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ storage }}
    >
      <SafeAreaProvider>
        <AppContext.Provider value={{ isOnline, isLoading }}>
          <NavigationContainer>
            <StatusBar style="auto" />
            {!isOnline && (
              <View style={styles.offlineBanner}>
                <Text style={styles.offlineText}>
                  You are offline. Changes will sync when connected.
                </Text>
              </View>
            )}
            {isAuthenticated ? <MainNavigator /> : <AuthScreen />}
          </NavigationContainer>
        </AppContext.Provider>
      </SafeAreaProvider>
    </PersistQueryClientProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F172A',
  },
  loadingText: {
    color: '#94A3B8',
    marginTop: 16,
    fontSize: 16,
  },
  screen: {
    flex: 1,
    backgroundColor: '#0F172A',
    padding: 24,
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#94A3B8',
    marginBottom: 24,
  },
  button: {
    backgroundColor: '#3B82F6',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  tabBar: {
    backgroundColor: '#1E293B',
    borderBottomWidth: 0,
    elevation: 0,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'none',
  },
  tabIndicator: {
    backgroundColor: '#3B82F6',
    height: 3,
  },
  offlineBanner: {
    backgroundColor: '#F59E0B',
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  offlineText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
});
