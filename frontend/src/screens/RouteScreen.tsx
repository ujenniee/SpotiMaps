import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Polyline, type Region } from 'react-native-maps';
import { colors, getGenreColor, getGenreFamily } from '../theme';
import { supabase } from '../lib/supabase';
import type { MatchedListeningEvent } from '../types/database';
import RouteShareModal from '../components/RouteShareModal';

import {
  startOnTheGoSession,
  endOnTheGoSession,
  getActiveOnTheGoSession,
  appendOnTheGoReadings,
  getOnTheGoSongs,
  buildRouteSegments,
  type OnTheGoSession,
  type RouteSegment,
} from '../services/OnTheGoService';

import {
  getCurrentLocation,
  type GPSReading,
} from '../services/LocationService';

const ROUTE_REGION: Region = {
  latitude: 47.655,
  longitude: -122.3062,
  latitudeDelta: 0.009,
  longitudeDelta: 0.009,
};

type Props = {
  userId: string | null;
  isTracking: boolean;
  isSettingsLoading: boolean;
  trackingStatus: string | null;
  onTrackingChange: (enabled: boolean) => Promise<void>;
};

export default function RouteScreen({
  userId,
  isTracking,
  isSettingsLoading,
  trackingStatus,
}: Props) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isTripActive, setIsTripActive] = useState(false);
  const [isTripLoading, setIsTripLoading] = useState(true);

  const [routeReadings, setRouteReadings] =
    useState<GPSReading[]>([]);

  const [tripSession, setTripSession] =
    useState<OnTheGoSession | null>(null);

  const [tripSongs, setTripSongs] =
    useState<MatchedListeningEvent[]>([]);

  const [shareSnapshot, setShareSnapshot] = useState<{
    routeSegments: RouteSegment[];
    routeLegend: { genre: string; color: string }[];
  } | null>(null);

  // Load an existing active trip.
  useEffect(() => {
    let cancelled = false;

    setIsTripLoading(true);
    setIsTripActive(false);
    setRouteReadings([]);
    setTripSession(null);
    setTripSongs([]);
    setError(null);

    const loadActiveTrip = async () => {
      if (!userId) {
        if (!cancelled) {
          setIsTripLoading(false);
        }
        return;
      }

      try {
        const session = await getActiveOnTheGoSession(userId);

        if (!cancelled) {
          setIsTripActive(session !== null);
          setRouteReadings(session?.readings ?? []);
          setTripSession(session);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Could not load your trip.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsTripLoading(false);
        }
      }
    };

    void loadActiveTrip();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Refresh GPS readings every three seconds.
  useEffect(() => {
    if (!userId || !isTripActive) {
      return;
    }

    let cancelled = false;

    const refreshRoute = async () => {
      try {
        const session = await getActiveOnTheGoSession(userId);

        if (!cancelled && session) {
          setRouteReadings(session.readings);
        }
      } catch (error) {
        console.error(
          'Could not refresh On-the-Go route:',
          error
        );
      }
    };

    void refreshRoute();

    const interval = setInterval(() => {
      void refreshRoute();
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [userId, isTripActive]);

  // Refresh listening history every five seconds.
  // Continue refreshing after the trip ends to allow
  // delayed Spotify history and genre synchronization.
  useEffect(() => {
    if (!tripSession || tripSession.userId !== userId) {
      return;
    }

    let cancelled = false;
    let isFetching = false;

    const refreshSongs = async () => {
      if (isFetching || cancelled) {
        return;
      }

      isFetching = true;

      try {
        const songs = await getOnTheGoSongs(
          supabase,
          tripSession
        );

        if (!cancelled) {
          setTripSongs(songs);
        }
      } catch (error) {
        console.error(
          'Could not retrieve On-the-Go songs:',
          error
        );
      } finally {
        isFetching = false;
      }
    };

    void refreshSongs();

    const interval = setInterval(() => {
      void refreshSongs();
    }, 5000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [tripSession, userId]);

  // Start or end an On-the-Go trip.
  const toggleTracking = async () => {
    if (
      isSaving ||
      isTripLoading ||
      isSettingsLoading ||
      !userId
    ) {
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      if (isTripActive) {
        // End the current trip.
        const completedTrip = await endOnTheGoSession(userId);

        setIsTripActive(false);
        setRouteReadings(completedTrip.readings);
        setTripSession(completedTrip);
      } else {
        // Location tracking must be enabled.
        if (!isTracking) {
          throw new Error(
            'Enable location tracking in Settings before starting a trip.'
          );
        }

        // Create a new trip.
        const session = await startOnTheGoSession(userId);

        setTripSession(session);
        setTripSongs([]);
        setRouteReadings([]);
        setIsTripActive(true);

        // Capture the starting GPS location immediately.
        try {
          const reading = await getCurrentLocation();

          if (reading) {
            await appendOnTheGoReadings(userId, [reading]);
          } else {
            console.warn(
              'Could not capture initial GPS reading.'
            );
          }

          // Retrieve all readings collected since the trip started.
          const updatedSession =
            await getActiveOnTheGoSession(userId);

          if (updatedSession) {
            setRouteReadings(updatedSession.readings);
          }
        } catch (locationError) {
          // Keep the trip active if initial GPS capture fails.
          console.warn(
            'Could not capture initial trip location:',
            locationError
          );
        }
      }
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Could not update your trip.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Match GPS readings with songs to create genre-colored segments.
  const routeSegments = useMemo(() => {
    if (!tripSession || tripSession.userId !== userId) {
      return [];
    }

    return buildRouteSegments(routeReadings, tripSongs);
  }, [routeReadings, tripSongs, tripSession, userId]);

  // Build the legend using only genres present in the route.
  const routeLegend = useMemo(() => {
    const genres = new Map<string, string>();

    for (const segment of routeSegments) {
      const genreFamily = getGenreFamily(segment.genre);
      const genreColor = getGenreColor(segment.genre);

      if (!genres.has(genreFamily)) {
        genres.set(genreFamily, genreColor);
      }
    }

    return Array.from(genres.entries()).map(
      ([genre, color]) => ({
        genre,
        color,
      })
    );
  }, [routeSegments]);

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={ROUTE_REGION}
        showsUserLocation
        followsUserLocation
      >
        {routeSegments.map((segment) => (
          <Polyline
            key={segment.id}
            coordinates={segment.coordinates}
            strokeColor={getGenreColor(segment.genre)}
            strokeWidth={5}
          />
        ))}
      </MapView>

      {/* Genre legend */}
      {routeLegend.length > 0 && (
        <View style={styles.legendContainer}>
          <Text style={styles.legendTitle}>
            Genre Key
          </Text>

          {routeLegend.map((item) => (
            <View
              key={item.genre}
              style={styles.legendRow}
            >
              <View
                style={[
                  styles.legendColor,
                  { backgroundColor: item.color },
                ]}
              />

              <Text style={styles.legendText}>
                {item.genre === 'Other'
                  ? 'Other / Unknown'
                  : item.genre}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View
        style={styles.bottomArea}
        pointerEvents="box-none"
      >
        {routeSegments.length > 0 && (
          <Pressable
            style={({ pressed }) => [
              styles.shareButton,
              pressed && styles.pressed,
            ]}
            onPress={() => setShareSnapshot({ routeSegments, routeLegend })}
            accessibilityRole="button"
            accessibilityLabel="Share On The Go map"
          >
            <Text style={styles.shareButtonText}>Share map</Text>
          </Pressable>
        )}

        <Pressable
          style={({ pressed }) => [
            styles.trackButton,
            isTripActive && styles.trackButtonActive,
            pressed && styles.pressed,
            (isSettingsLoading ||
              isSaving ||
              isTripLoading ||
              !userId) &&
              styles.disabled,
          ]}
          onPress={() => void toggleTracking()}
          disabled={
            isSettingsLoading ||
            isSaving ||
            isTripLoading ||
            !userId
          }
          accessibilityRole="button"
          accessibilityState={{
            disabled:
              isSettingsLoading ||
              isSaving ||
              isTripLoading ||
              !userId,
          }}
        >
          <Text
            style={[
              styles.trackButtonText,
              isTripActive && styles.trackButtonTextActive,
            ]}
          >
            {isSaving || isTripLoading
              ? 'Loading…'
              : isTripActive
                ? 'End Tracking'
                : 'Start Tracking'}
          </Text>
        </Pressable>

        {error || trackingStatus ? (
          <Text style={styles.statusText}>
            {error ?? trackingStatus}
          </Text>
        ) : null}
      </View>

      <RouteShareModal
        visible={shareSnapshot !== null}
        routeSegments={shareSnapshot?.routeSegments ?? []}
        routeLegend={shareSnapshot?.routeLegend ?? []}
        onClose={() => setShareSnapshot(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  // Genre legend styles.
  legendContainer: {
    position: 'absolute',
    top: 100,
    left: 16,
    backgroundColor: colors.white,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    minWidth: 120,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 4,
  },
  legendTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  legendColor: {
    width: 22,
    height: 6,
    borderRadius: 3,
    marginRight: 10,
  },
  legendText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text,
  },

  // Tracking button styles.
  bottomArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 24,
    alignItems: 'center',
  },
  trackButton: {
    backgroundColor: colors.spotifyGreen,
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 999,
  },
  shareButton: {
    backgroundColor: colors.white,
    paddingVertical: 11,
    paddingHorizontal: 24,
    borderRadius: 999,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.card,
  },
  shareButtonText: {
    fontSize: 15,
    color: colors.text,
    fontWeight: '700',
  },
  trackButtonActive: {
    backgroundColor: colors.error,
  },
  trackButtonText: {
    fontSize: 18,
    color: colors.text,
  },
  trackButtonTextActive: {
    color: colors.white,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
  statusText: {
    marginTop: 8,
    marginHorizontal: 20,
    padding: 8,
    borderRadius: 6,
    color: colors.error,
    backgroundColor: colors.white,
    textAlign: 'center',
  },
});