import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Alert, AppState, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import { colors } from './src/theme';
import ActionButton from './src/components/ActionButton';
import LocationAvailabilityAlert from './src/components/LocationAvailabilityAlert';
import LoginScreen from './src/screens/LoginScreen';
import SpotifyConnectScreen from './src/screens/SpotifyConnectScreen';
import LocationPermissionScreen from './src/screens/LocationPermissionScreen';
import MapScreen from './src/screens/MapScreen';
import RouteScreen from './src/screens/RouteScreen';
import FriendScreen from './src/screens/FriendScreen';
import PrivacyScreen from './src/screens/PrivacyScreen';
import FriendMapScreen from './src/screens/FriendMapScreen';
import {
  getCurrentLocation,
  startTracking,
  stopTracking,
  startBackgroundTracking,
  stopBackgroundTracking,
  isBackgroundTracking,
  setGPSOwner,
  clearGPSOwner,
  syncPendingGPSReadings,
  type GPSReading,
} from './src/services/LocationService';
import {
  getPrivacySettings,
  updatePrivacySettings,
  type PrivacySettings,
  type PrivacySettingsUpdate,
} from './src/services/PrivacySettingsService';
import { getSupabaseSession } from './src/services/SupabaseAuthService';
import {
  connectSpotifyAccount,
  disconnectSpotifyAccount,
  type SpotifyConnection,
} from './src/services/SpotifyAuthService';
import {
  SpotifyHistoryError,
  syncListeningHistory,
} from './src/services/SpotifyHistoryService';
import { supabase } from './src/lib/supabase';

const SKIP_LOGIN_FOR_TESTING = false;

const Tab = createBottomTabNavigator();

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const TAB_ICONS: Record<string, IconName> = {
  Map: 'map-marker',
  'On-The-Go': 'map-marker-path',
  Friends: 'account-group',
  Settings: 'cog',
  'GPS Test': 'crosshairs-gps',
};

type Step = 'login' | 'spotify' | 'location' | 'app';

// GPS testing screen
type GpsTestScreenProps = {
  trackingEnabled: boolean;
  onTrackingChange: (enabled: boolean) => Promise<void>;
};

function GpsTestScreen({ trackingEnabled, onTrackingChange }: GpsTestScreenProps) {
  const [gpsReading, setGpsReading] = useState<GPSReading | null>(null);
  const [gpsMessage, setGpsMessage] = useState('');
  const [readingCount, setReadingCount] = useState<number | null>(null);

  const testGPS = useCallback(async () => {
    setGpsMessage('Getting GPS location...');
    const reading = await getCurrentLocation();
    if (reading) {
      setGpsReading(reading);
      setGpsMessage('GPS location received!');
    } else {
      setGpsReading(null);
      setGpsMessage('Could not get GPS location.');
    }
  }, []);

  const handleTrackingChange = async () => {
    try {
      await onTrackingChange(!trackingEnabled);
      setReadingCount(null);
      setGpsMessage(trackingEnabled ? 'GPS tracking stopped.' : 'GPS tracking enabled.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not update GPS tracking.';
      setGpsMessage(message);
    }
  };

  return (
    <View style={styles.appContainer}>
      <ActionButton label="Test GPS" onPress={testGPS} />
      <ActionButton
        label={trackingEnabled ? 'Stop GPS Tracking' : 'Start GPS Tracking'}
        onPress={handleTrackingChange}
      />
      <Text style={styles.statusText}>{gpsMessage}</Text>
      {readingCount !== null && (
        <Text style={styles.readingText}>Recorded GPS readings: {readingCount}</Text>
      )}
      {gpsReading && (
        <View style={styles.readingContainer}>
          <Text style={styles.readingText}>Latitude: {gpsReading.latitude}</Text>
          <Text style={styles.readingText}>Longitude: {gpsReading.longitude}</Text>
          <Text style={styles.readingText}>
            Timestamp: {new Date(gpsReading.timestamp).toLocaleString()}
          </Text>
        </View>
      )}
    </View>
  );
}

export default function App() {
  const [step, setStep] = useState<Step>(SKIP_LOGIN_FOR_TESTING ? 'app' : 'login');
  const [isCheckingSession, setIsCheckingSession] = useState(!SKIP_LOGIN_FOR_TESTING);
  const [gpsOwnerId, setGpsOwnerId] = useState<string | null>(null);
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings | null>(null);
  const [isPrivacySettingsLoading, setIsPrivacySettingsLoading] = useState(false);
  const [privacySettingsError, setPrivacySettingsError] = useState<string | null>(null);
  const [privacySettingsReloadKey, setPrivacySettingsReloadKey] = useState(0);
  const [trackingStatus, setTrackingStatus] = useState<string | null>(null);
  const logoutRequested = useRef(false);
  const isLocationTrackingEnabled = privacySettings?.location_tracking_enabled;
  const [spotifyConnection, setSpotifyConnection] = useState<SpotifyConnection | null>(null);
  const [spotifyDisplayName, setSpotifyDisplayName] = useState<string | null>(null);
  const [mapRefreshVersion, setMapRefreshVersion] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [needsSpotifyReconnect, setNeedsSpotifyReconnect] = useState(false);
  const [isReconnectingSpotify, setIsReconnectingSpotify] = useState(false);
  const spotifyConnectionRef = useRef<SpotifyConnection | null>(null);
  const currentUserId = useRef<string | null>(null);
  const sessionVersion = useRef(0);
  const reconnectAttempt = useRef(0);
  const reconnecting = useRef(false);
  const spotifyRetryAt = useRef(0);
  const spotifyProblem = useRef<string | null>(null);
  // These survive effect restarts so an old request cannot overlap a new one.
  const syncInFlight = useRef(false);
  const syncRequested = useRef(false);
  const requestSync = useRef<(() => void) | null>(null);

  const clearSpotifySession = useCallback(() => {
    sessionVersion.current += 1;
    reconnectAttempt.current += 1;
    reconnecting.current = false;
    spotifyConnectionRef.current = null;
    spotifyRetryAt.current = 0;
    spotifyProblem.current = null;
    syncRequested.current = false;
    setSpotifyConnection(null);
    setNeedsSpotifyReconnect(false);
    setIsReconnectingSpotify(false);
    setSyncError(null);
  }, []);

  const rememberSpotifyConnection = useCallback((connection: SpotifyConnection) => {
    spotifyConnectionRef.current = connection;
    spotifyProblem.current = null;
    setSpotifyConnection(connection);
    setNeedsSpotifyReconnect(false);
    setSyncError(null);
  }, []);

  useEffect(() => () => {
    sessionVersion.current += 1;
    reconnectAttempt.current += 1;
    spotifyConnectionRef.current = null;
    requestSync.current = null;
  }, []);

  const cleanupGPSTracking = useCallback(async () => {
    // Stop foreground tracking
    stopTracking();

    // Stop background tracking
    if (await isBackgroundTracking()) {
      await stopBackgroundTracking();
    }

    // Remove the active owner, not their saved GPS history
    await clearGPSOwner();
    setGpsOwnerId(null);
    setPrivacySettings(null);
    setPrivacySettingsError(null);
    setTrackingStatus(null);

    console.log('GPS tracking stopped and owner cleared.');
  }, []);

  const savePrivacySettings = useCallback(async (updates: PrivacySettingsUpdate) => {
    const savedSettings = await updatePrivacySettings(supabase, updates);
    setPrivacySettings(savedSettings);
    setPrivacySettingsError(null);
  }, []);

  const setTrackingEnabled = useCallback(async (enabled: boolean) => {
    if (enabled) {
      const foreground = await Location.getForegroundPermissionsAsync();

      if (!foreground.granted) {
        const requested = await Location.requestForegroundPermissionsAsync();

        if (!requested.granted) {
          setTrackingStatus('Location permission is required to enable tracking.');
          return;
        }
      }
    }

    await savePrivacySettings({ location_tracking_enabled: enabled });

    if (!enabled) {
      setTrackingStatus(null);
    }
  }, [savePrivacySettings]);

  // Restore Supabase login session
  useEffect(() => {
    if (SKIP_LOGIN_FOR_TESTING) {
      return;
    }

    let isMounted = true;

    async function restoreSession() {
      try {
        const session = await getSupabaseSession();

        if (!isMounted) {
          return;
        }

        currentUserId.current = session?.user.id ?? null;

        setStep(
          session
            ? Constants.appOwnership === 'expo'
              ? 'location'
              : 'spotify'
            : 'login'
        );
      } catch (error) {
        console.warn('Failed to restore Supabase session:', error);

        if (isMounted) {
          setStep('login');
        }
      } finally {
        if (isMounted) {
          setIsCheckingSession(false);
        }
      }
    }

    void restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  // Screen navigation
  const goToLogin = useCallback(async () => {
    try {
      logoutRequested.current = true;
      clearSpotifySession();
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw error;
      }

      await cleanupGPSTracking();
      setStep('login');
    } catch (error) {
      logoutRequested.current = false;
      if (currentUserId.current && Constants.appOwnership !== 'expo') {
        spotifyProblem.current = 'Sign-out failed. Reconnect Spotify to resume song imports.';
        setSyncError(spotifyProblem.current);
        setNeedsSpotifyReconnect(true);
      }
      console.error('Failed to sign out or clean up GPS tracking:', error);
      throw error;
    } finally {
      logoutRequested.current = false;
    }
  }, [cleanupGPSTracking, clearSpotifySession]);

  const goToSpotify = useCallback(() => {
    setStep('spotify');
  }, []);

  const goToLocation = useCallback((connection: SpotifyConnection) => {
    if (logoutRequested.current
      || (currentUserId.current && currentUserId.current !== connection.userId)) return;
    currentUserId.current = connection.userId;
    rememberSpotifyConnection(connection);
    setStep('location');
  }, [rememberSpotifyConnection]);

  const reconnectSpotify = useCallback(async () => {
    const ownerId = currentUserId.current;
    if (!ownerId || reconnecting.current || logoutRequested.current) return;

    const version = sessionVersion.current;
    const attempt = ++reconnectAttempt.current;
    const isCurrent = () => version === sessionVersion.current
      && attempt === reconnectAttempt.current && currentUserId.current === ownerId
      && !logoutRequested.current;
    reconnecting.current = true;
    setIsReconnectingSpotify(true);
    try {
      const connection = await connectSpotifyAccount();
      if (!isCurrent() || !connection || connection.userId !== ownerId) return;
      rememberSpotifyConnection(connection);
      requestSync.current?.();
    } catch (error) {
      if (isCurrent()) {
        spotifyProblem.current = error instanceof Error ? error.message : 'Could not reconnect Spotify.';
        setSyncError(spotifyProblem.current);
      }
    } finally {
      if (isCurrent()) {
        reconnecting.current = false;
        setIsReconnectingSpotify(false);
      }
    }
  }, [rememberSpotifyConnection]);

  const goToApp = useCallback(() => {
    setStep('app');
  }, []);


  const disconnectSpotify = useCallback(async () => {
    await disconnectSpotifyAccount();
    clearSpotifySession();
    setSpotifyDisplayName(null);
  }, [clearSpotifySession]);

  const connectSpotifyFromSettings = useCallback(async () => {
    const connection = await connectSpotifyAccount();
    if (!connection) return; 
    if (currentUserId.current && connection.userId !== currentUserId.current) {
      throw new Error('Your SpotiMaps account changed. Try connecting Spotify again.');
    }
    currentUserId.current = connection.userId;
    rememberSpotifyConnection(connection);
    requestSync.current?.();
  }, [rememberSpotifyConnection]);

  useEffect(() => {
    if (step === 'login') {
      setPrivacySettings(null);
      setIsPrivacySettingsLoading(false);
      setPrivacySettingsError(null);
      return;
    }

    let cancelled = false;
    setIsPrivacySettingsLoading(true);
    setPrivacySettingsError(null);

    const loadSettings = async () => {
      try {
        const settings = await getPrivacySettings(supabase);
        if (cancelled) return;

        if (!settings.location_tracking_enabled) {
          stopTracking();
          await stopBackgroundTracking();
        }
        if (!cancelled) {
          setPrivacySettings(settings);
        }
      } catch (error) {
        if (!cancelled) {
          setPrivacySettings(null);
          setPrivacySettingsError(
            error instanceof Error ? error.message : 'Could not load privacy settings.',
          );
        }
      } finally {
        if (!cancelled) {
          setIsPrivacySettingsLoading(false);
        }
      }
    };

    void loadSettings();
    return () => {
      cancelled = true;
    };
  }, [step, privacySettingsReloadKey]);

  // Stop GPS tracking when the Supabase user signs out
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        currentUserId.current = null;
        clearSpotifySession();
        if (logoutRequested.current) {
          return;
        }

        Alert.alert(
          'Session Expired',
          'Your SpotiMaps session expired. Log in again to continue.',
          [{ text: 'Log In' }],
        );
        setStep('login');
        void cleanupGPSTracking()
          .catch((error) => {
            console.error('Failed to clean up GPS after sign-out:', error);
          });
        return;
      }

      const nextUserId = session?.user.id;
      if (nextUserId && currentUserId.current && nextUserId !== currentUserId.current) {
        // Switching SpotiMaps accounts must never reuse the previous Spotify token.
        clearSpotifySession();
        currentUserId.current = nextUserId;
        const version = sessionVersion.current;
        setGpsOwnerId(null);
        setStep('login');
        void cleanupGPSTracking().then(() => {
          if (version === sessionVersion.current && currentUserId.current === nextUserId) {
            setStep(Constants.appOwnership === 'expo' ? 'location' : 'spotify');
          }
        }).catch((error) => {
          console.error('Failed to clean up GPS after account change:', error);
        });
      } else if (nextUserId) {
        currentUserId.current = nextUserId;
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [cleanupGPSTracking, clearSpotifySession]);

  // Identify the Supabase user before starting automatic GPS tracking
  useEffect(() => {
    if (step !== 'app') {
      setGpsOwnerId(null);
      return;
    }

    let cancelled = false;

    const identifyGPSOwner = async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();

        if (cancelled) return;

        if (error || !user) {
          console.warn('Cannot start GPS tracking without a logged-in user.');
          setGpsOwnerId(null);
          return;
        }

        if (cancelled) return;

        await setGPSOwner(user.id);

        if (cancelled) return;

        currentUserId.current = user.id;
        setGpsOwnerId(user.id);
        console.log('GPS owner identified successfully.');
      } catch (error) {
        console.error('Failed to identify GPS owner:', error);

        if (!cancelled) {
          setGpsOwnerId(null);
        }
      }
    };

    void identifyGPSOwner();

    return () => {
      cancelled = true;
    };
  }, [step]);

  // Automatically start GPS tracking based on location permissions
  useEffect(() => {
    if (
      step !== 'app' ||
      !gpsOwnerId ||
      isLocationTrackingEnabled === undefined
    ) {
      return;
    }

    let cancelled = false;

    const startAutomaticTracking = async () => {
      try {
        // If tracking is disabled, stop everything
        if (!isLocationTrackingEnabled) {
          stopTracking();
          await stopBackgroundTracking();

          if (!cancelled) {
            setTrackingStatus(null);
          }

          return;
        }

        // Check both foreground and background permissions
        const foreground = await Location.getForegroundPermissionsAsync();

        const background =
          Constants.appOwnership !== 'expo'
            ? await Location.getBackgroundPermissionsAsync()
            : null;

        if (cancelled) return;

        // CASE 1: Both permissions granted (Always)
        if (foreground.granted && background?.granted) {
          // Stop foreground tracking before starting background tracking
          stopTracking();

          const alreadyTracking = await isBackgroundTracking();

          if (cancelled) return;

          const started = alreadyTracking
            ? true
            : await startBackgroundTracking();

          if (cancelled) return;

          if (started) {
            setTrackingStatus(null);
            console.log('Automatic background GPS tracking started.');
          } else {
            setTrackingStatus('Could not start background GPS tracking.');
            console.warn('Automatic background GPS tracking could not start.');
          }

          return;
        }

        // CASE 2: Only foreground permission granted (While Using)
        if (foreground.granted) {
          // Stop background tracking before starting foreground tracking
          await stopBackgroundTracking();

          if (cancelled) return;

          const started = await startTracking(gpsOwnerId);

          if (cancelled) {
            if (started) stopTracking();
            return;
          }

          if (started) {
            setTrackingStatus(null);
            console.log('Automatic foreground GPS tracking started.');
          } else {
            setTrackingStatus('Could not start foreground GPS tracking.');
            console.warn('Automatic foreground GPS tracking could not start.');
          }

          return;
        }

        // CASE 3: No location permission
        stopTracking();
        await stopBackgroundTracking();

        if (!cancelled) {
          setTrackingStatus('Location permission is not granted.');
          console.warn('GPS tracking could not start: no location permission.');
        }
      } catch (error) {
        console.warn('Automatic GPS tracking failed:', error);

        if (!cancelled) {
          setTrackingStatus(
            error instanceof Error
              ? error.message
              : 'Failed to start GPS tracking.'
          );
        }
      }
    };

    void startAutomaticTracking();

    return () => {
      cancelled = true;
      stopTracking();
    };
  }, [step, gpsOwnerId, isLocationTrackingEnabled]);

  // Upload GPS, ingest Spotify plays, then ask the map to retrieve matched data.
  useEffect(() => {
    if (step !== 'app' || !gpsOwnerId) {
      return;
    }

    let cancelled = false;
    let isForeground = AppState.currentState === 'active';
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const isCurrent = () => !cancelled && !logoutRequested.current
      && currentUserId.current === gpsOwnerId;

    const sync = () => {
      if (!isCurrent() || !isForeground) return;
      if (syncInFlight.current) {
        syncRequested.current = true;
        return;
      }
      syncRequested.current = false;
      syncInFlight.current = true;
      const version = sessionVersion.current;
      const canRun = () => isCurrent() && isForeground && version === sessionVersion.current;

      const run = async () => {
        let gpsError: string | null = null;
        try {
          await syncPendingGPSReadings(supabase);
        } catch (error) {
          gpsError = error instanceof Error ? error.message : 'Could not upload GPS readings.';
        }
        if (!canRun()) return;

        // Check actual authentication as well as our locally remembered owner.
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (!canRun() || authError || auth.user?.id !== gpsOwnerId) return;
        const connection = spotifyConnectionRef.current;
        if (connection?.userId === gpsOwnerId && Date.now() >= spotifyRetryAt.current) {
          if (connection.expiresAt !== null && connection.expiresAt <= Date.now()) {
            spotifyConnectionRef.current = null;
            setSpotifyConnection(null);
            setNeedsSpotifyReconnect(true);
            spotifyProblem.current = 'Spotify authorization expired. Reconnect Spotify to import new songs.';
          } else {
            try {
              const result = await syncListeningHistory(
                supabase, connection.accessToken, undefined, connection.userId,
              );
              if (!canRun()) return;
              if (spotifyConnectionRef.current === connection) {
                spotifyRetryAt.current = 0;
                spotifyProblem.current = result.matchingError
                  ? `Songs saved, but location matching needs retry: ${result.matchingError}` : null;
              }
            } catch (error) {
              if (!canRun()) return;
              if (spotifyConnectionRef.current === connection) {
                spotifyProblem.current = error instanceof Error ? error.message : 'Could not import Spotify songs.';
                if (error instanceof SpotifyHistoryError) {
                  if (error.status === 401 || error.status === 403) {
                    spotifyConnectionRef.current = null;
                    setSpotifyConnection(null);
                    setNeedsSpotifyReconnect(true);
                  } else if (error.status === 429) {
                    spotifyRetryAt.current = Date.now() + (error.retryAfterSeconds ?? 30) * 1000;
                  }
                }
              }
            }
          }
        }

        // A Spotify error does not prevent showing songs already saved in Supabase.
        if (canRun()) {
          setSyncError(gpsError ?? spotifyProblem.current);
          setMapRefreshVersion((value) => value + 1);
        }
      };

      void run().catch((error) => {
        if (canRun()) {
          setSyncError(error instanceof Error ? error.message : 'Could not synchronize listening history.');
          setMapRefreshVersion((value) => value + 1);
        }
      }).finally(() => {
        syncInFlight.current = false;
        if (syncRequested.current) {
          syncRequested.current = false;
          requestSync.current?.();
        }
      });
    };

    const stopTimer = () => {
      if (intervalId !== null) clearInterval(intervalId);
      intervalId = null;
    };
    const startTimer = () => {
      stopTimer();
      sync();
      intervalId = setInterval(sync, 30000);
    };
    requestSync.current = sync;
    if (isForeground) startTimer();
    const subscription = AppState.addEventListener('change', (state) => {
      const wasForeground = isForeground;
      isForeground = state === 'active';
      if (isForeground && !wasForeground) startTimer();
      else if (!isForeground) {
        stopTimer();
        syncRequested.current = false;
      }
    });

    return () => {
      cancelled = true;
      stopTimer();
      subscription.remove();
      syncRequested.current = false;
      if (requestSync.current === sync) requestSync.current = null;
    };
  }, [step, gpsOwnerId]);

  // Loading screen
  if (isCheckingSession) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.spotifyGreen} />
          <Text style={styles.loadingText}>Loading your session...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <LocationAvailabilityAlert enabled={step === 'app'} />

      {/* Login */}
      {step === 'login' && <LoginScreen onLogin={goToSpotify} />}

      {/* Spotify authentication */}
      {step === 'spotify' && (
        <SpotifyConnectScreen onConnected={goToLocation} onLogout={goToLogin} />
      )}

      {/* Location permissions */}
      {step === 'location' && <LocationPermissionScreen onDone={goToApp} />}

      {/* Main app */}
      {step === 'app' && (
        <NavigationContainer>
          <Tab.Navigator
            screenOptions={({ route }) => ({
              headerShown: false,
              tabBarStyle: {
                backgroundColor: colors.sage,
              },
              tabBarActiveTintColor: colors.text,
              tabBarInactiveTintColor: colors.textMuted,
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name={TAB_ICONS[route.name]} color={color} size={size} />
              ),
            })}
          >
            <Tab.Screen name="Map">
              {() => (
                <MapScreen
                  refreshVersion={mapRefreshVersion}
                  syncError={syncError}
                  onReconnectSpotify={needsSpotifyReconnect && !spotifyConnection
                    ? () => { void reconnectSpotify(); } : undefined}
                  isReconnectingSpotify={isReconnectingSpotify}
                />
              )}
            </Tab.Screen>

            <Tab.Screen name="On-The-Go">
              {() => (
                <RouteScreen
                  userId={gpsOwnerId}
                  isTracking={isLocationTrackingEnabled ?? false}
                  isSettingsLoading={isPrivacySettingsLoading || !privacySettings}
                  trackingStatus={trackingStatus}
                  onTrackingChange={setTrackingEnabled}
                />
              )}
            </Tab.Screen>

            <Tab.Screen name="Friends" component={FriendScreen} />

            <Tab.Screen name="Settings">
              {() => (
                <PrivacyScreen
                  settings={privacySettings}
                  isSettingsLoading={isPrivacySettingsLoading}
                  settingsError={privacySettingsError}
                  trackingStatus={trackingStatus}
                  spotifyConnected={spotifyConnection !== null}
                  onDisconnectSpotify={disconnectSpotify}
                  onConnectSpotify={connectSpotifyFromSettings}
                  onSave={savePrivacySettings}
                  onRetry={() => setPrivacySettingsReloadKey((key) => key + 1)}
                  onLogout={goToLogin}
                />
              )}
            </Tab.Screen>

            <Tab.Screen name="GPS Test">
              {() => (
                <GpsTestScreen
                  trackingEnabled={isLocationTrackingEnabled ?? false}
                  onTrackingChange={setTrackingEnabled}
                />
              )}
            </Tab.Screen>
          </Tab.Navigator>
        </NavigationContainer>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: colors.text,
  },
  appContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
    paddingHorizontal: 24,
    gap: 16,
  },
  statusText: {
    fontSize: 16,
    color: colors.text,
    textAlign: 'center',
  },
  readingContainer: {
    marginTop: 8,
    alignItems: 'center',
  },
  readingText: {
    color: colors.text,
    fontSize: 15,
    marginBottom: 4,
  },
});