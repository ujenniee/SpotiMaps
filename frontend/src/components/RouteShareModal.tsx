import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import MapView, { Polyline, type Region } from 'react-native-maps';
import ViewShot, { captureRef, type ViewShotRef } from 'react-native-view-shot';
import { colors, getGenreColor } from '../theme';
import type { RouteSegment } from '../services/OnTheGoService';
import {
  getMapExportRegionFromCoordinates,
  type MapExportRegion,
} from '../utils/mapExport';
import { STORY_SHARE_FORMAT } from '../utils/mapShareFormat';

type Props = {
  visible: boolean;
  routeSegments: RouteSegment[];
  routeLegend: { genre: string; color: string }[];
  onClose: () => void;
};

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    return error.message;
  }
  return typeof error === 'string' ? error : fallback;
}

function ModalSafeAreaView({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={['top', 'right', 'bottom', 'left']} style={styles.screen}>
        {children}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export default function RouteShareModal({
  visible,
  routeSegments,
  routeLegend,
  onClose,
}: Props) {
  const captureViewRef = useRef<ViewShotRef | null>(null);
  const mapRef = useRef<MapView | null>(null);
  const snapshotRequestedRef = useRef(false);
  const [mapSnapshotUri, setMapSnapshotUri] = useState<string | null>(null);
  const [isMapImageReady, setIsMapImageReady] = useState(false);
  const [isCapturingMap, setIsCapturingMap] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { width: windowWidth } = useWindowDimensions();
  const artworkScale = Math.max(0.1, Math.min(1, (windowWidth - 40) / STORY_SHARE_FORMAT.artworkWidth));

  const coordinates = useMemo(
    () => routeSegments.flatMap((segment) => segment.coordinates),
    [routeSegments],
  );
  const mapRegion: MapExportRegion = useMemo(
    () => getMapExportRegionFromCoordinates(
      coordinates,
      STORY_SHARE_FORMAT.mapWidth / STORY_SHARE_FORMAT.mapHeight,
    ),
    [coordinates],
  );
  const nativeRegion: Region = mapRegion;

  useEffect(() => {
    if (!visible) {
      return;
    }

    snapshotRequestedRef.current = false;
    setMapSnapshotUri(null);
    setIsMapImageReady(false);
    setIsCapturingMap(false);
    setIsSharing(false);
    setMessage('');
    setError('');
  }, [routeSegments, visible]);

  const captureNativeMapSnapshot = async () => {
    if (snapshotRequestedRef.current || !mapRef.current) {
      return;
    }

    snapshotRequestedRef.current = true;
    setIsCapturingMap(true);
    setError('');

    try {
      const imageUri = await mapRef.current.takeSnapshot({
        width: STORY_SHARE_FORMAT.mapWidth,
        height: STORY_SHARE_FORMAT.mapHeight,
        ...(Platform.OS === 'ios' ? { region: nativeRegion } : {}),
        format: 'png',
        quality: 1,
        result: 'file',
      });

      if (!imageUri) {
        throw new Error('Could not create the route image.');
      }

      setMapSnapshotUri(imageUri);
    } catch (snapshotError) {
      snapshotRequestedRef.current = false;
      setError(getErrorMessage(snapshotError, 'Could not create the route image.'));
    } finally {
      setIsCapturingMap(false);
    }
  };

  const shareImage = async () => {
    if (!captureViewRef.current) {
      setError('The route image is not ready yet. Please wait.');
      return;
    }
    if (!isMapImageReady) {
      setError('The route image is still being prepared. Please wait.');
      return;
    }

    setIsSharing(true);
    setMessage('');
    setError('');
    try {
      const pixelRatio = Platform.OS === 'ios' ? PixelRatio.get() : 1;
      const imageUri = await captureRef(captureViewRef.current, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
        width: STORY_SHARE_FORMAT.width / pixelRatio,
        height: STORY_SHARE_FORMAT.height / pixelRatio,
      });
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Sharing is not available on this device.');
      }
      await Sharing.shareAsync(imageUri, {
        dialogTitle: 'Share your SpotiMaps image',
        mimeType: 'image/png',
        UTI: 'public.png',
      });
      setMessage('Your On The Go map is ready to share.');
    } catch (shareError) {
      setError(getErrorMessage(shareError, 'Could not share the route image.'));
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalSafeAreaView>
        <View style={styles.topBar}>
          <Pressable
            onPress={onClose}
            style={styles.closeButton}
            accessibilityRole="button"
            accessibilityLabel="Close route export"
          >
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
          <Text style={styles.screenTitle}>Share your On The Go map</Text>
          <View style={styles.topBarSpacer} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View
            testID="route-share-artwork-preview"
            style={[
              styles.artworkFrame,
              { aspectRatio: STORY_SHARE_FORMAT.width / STORY_SHARE_FORMAT.height },
            ]}
          >
            <ViewShot
              ref={captureViewRef}
              style={[
                styles.artwork,
                { aspectRatio: STORY_SHARE_FORMAT.width / STORY_SHARE_FORMAT.height },
              ]}
            >
              <View
                style={[
                  styles.artworkContent,
                  { transform: [{ scale: artworkScale }] },
                ]}
              >
                <View style={styles.artworkHeader}>
                  <View style={styles.brandPill}>
                    <Text style={styles.brandText}>SPOTIMAPS</Text>
                  </View>
                  <Text style={styles.eyebrow}>ON THE GO</Text>
                  <Text style={styles.artworkTitle}>Your trip, mapped.</Text>
                  <Text style={styles.artworkSubtitle}>A route through your music.</Text>
                </View>

                <View
                  testID="route-share-map-frame"
                  style={[
                    styles.mapFrame,
                    { aspectRatio: STORY_SHARE_FORMAT.mapWidth / STORY_SHARE_FORMAT.mapHeight },
                  ]}
                >
                  {mapSnapshotUri ? (
                    <Image
                      testID="route-export-snapshot"
                      source={{ uri: mapSnapshotUri }}
                      style={styles.map}
                      resizeMode="cover"
                      onLoad={() => setIsMapImageReady(true)}
                      onError={() => {
                        setMapSnapshotUri(null);
                        setIsMapImageReady(false);
                        snapshotRequestedRef.current = false;
                        setError('Could not load the saved route image. Please try again.');
                      }}
                    />
                  ) : (
                    <>
                      <MapView
                        ref={mapRef}
                        testID="route-export-native-preview"
                        style={styles.map}
                        region={nativeRegion}
                        mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
                        onMapReady={() => void captureNativeMapSnapshot()}
                        onMapLoaded={() => void captureNativeMapSnapshot()}
                        pointerEvents="none"
                        scrollEnabled={false}
                        zoomEnabled={false}
                        rotateEnabled={false}
                        pitchEnabled={false}
                        toolbarEnabled={false}
                        showsCompass={false}
                        showsUserLocation={false}
                        showsMyLocationButton={false}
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
                      <View
                        style={styles.mapLoading}
                        accessibilityLabel={error ? 'Route image could not be prepared' : 'Preparing route image'}
                      >
                        {error ? (
                          <>
                            <Text style={styles.mapErrorText} accessibilityRole="alert">{error}</Text>
                            <Pressable
                              onPress={() => void captureNativeMapSnapshot()}
                              style={styles.mapRetryButton}
                              accessibilityRole="button"
                              accessibilityLabel="Retry route image"
                            >
                              <Text style={styles.mapRetryText}>Try again</Text>
                            </Pressable>
                          </>
                        ) : (
                          <ActivityIndicator size="small" color={colors.text} />
                        )}
                      </View>
                    </>
                  )}
                  {mapSnapshotUri ? (
                    <View pointerEvents="none" style={styles.mapCaption}>
                      <Text style={styles.mapCaptionText}>YOUR ON THE GO ROUTE</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.genreCard}>
                  <Text style={styles.genreEyebrow}>GENRE KEY</Text>
                  <View style={styles.genreRow}>
                    {routeLegend.slice(0, 6).map((item) => (
                      <View key={item.genre} style={styles.genreChip}>
                        <View style={[styles.genreDot, { backgroundColor: item.color }]} />
                        <Text numberOfLines={1} style={styles.genreText}>
                          {item.genre === 'Other' ? 'Other / Unknown' : item.genre}
                        </Text>
                      </View>
                    ))}
                    {routeLegend.length > 6 ? (
                      <Text style={styles.moreGenres}>+{routeLegend.length - 6}</Text>
                    ) : null}
                  </View>
                </View>
                <Text style={styles.footer}>MADE OF PLACES &amp; PLAYLISTS</Text>
              </View>
            </ViewShot>
          </View>

          <Text style={styles.hint}>
            A snapshot of your On The Go route and its listening genres.
          </Text>

          {error && mapSnapshotUri
            ? <Text style={styles.errorText} accessibilityRole="alert">{error}</Text>
            : null}
          {message
            ? <Text style={styles.successText} accessibilityRole="summary">{message}</Text>
            : null}

          <View style={styles.actions}>
            <Pressable
              onPress={() => void shareImage()}
              disabled={isSharing || isCapturingMap || !isMapImageReady}
              style={({ pressed }) => [
                styles.shareButton,
                (isSharing || isCapturingMap || !isMapImageReady || pressed) && styles.buttonMuted,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Share route image"
              accessibilityState={{ disabled: isSharing || isCapturingMap || !isMapImageReady }}
            >
              {isSharing || isCapturingMap
                ? <ActivityIndicator color="#171A33" />
                : <Text style={styles.shareButtonText}>Share</Text>}
            </Pressable>
          </View>
        </ScrollView>
      </ModalSafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F6F2E9',
  },
  topBar: {
    minHeight: 56,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0,
    zIndex: 2,
    elevation: 2,
    backgroundColor: '#F6F2E9',
  },
  closeButton: {
    minWidth: 56,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  closeText: {
    fontSize: 15,
    color: colors.textMuted,
  },
  screenTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  topBarSpacer: {
    width: 56,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    alignItems: 'center',
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  artworkFrame: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#171A33',
  },
  artwork: {
    width: '100%',
    backgroundColor: '#171A33',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  artworkContent: {
    width: STORY_SHARE_FORMAT.artworkWidth,
    height: STORY_SHARE_FORMAT.artworkHeight,
    paddingHorizontal: 18,
    paddingTop: 48,
    paddingBottom: 56,
    justifyContent: 'space-between',
  },
  artworkHeader: {
    marginBottom: 8,
  },
  brandPill: {
    alignSelf: 'flex-start',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: '#D5F26D',
    marginBottom: 9,
  },
  brandText: {
    color: '#171A33',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  eyebrow: {
    color: '#BBC0D7',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 5,
  },
  artworkTitle: {
    color: colors.white,
    fontSize: 26,
    lineHeight: 31,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  artworkSubtitle: {
    color: '#BBC0D7',
    fontSize: 13,
    marginTop: 5,
  },
  mapFrame: {
    width: '100%',
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#D8E0D9',
  },
  map: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#DCE6DB',
  },
  mapLoading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    backgroundColor: '#D8E0D9',
  },
  mapCaption: {
    position: 'absolute',
    left: 11,
    top: 11,
    zIndex: 2,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(23, 26, 51, 0.82)',
  },
  mapCaptionText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '600',
  },
  mapErrorText: {
    maxWidth: '100%',
    color: colors.text,
    fontSize: 13,
    textAlign: 'center',
  },
  mapRetryButton: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.white,
  },
  mapRetryText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  genreCard: {
    backgroundColor: '#222540',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  genreEyebrow: {
    color: '#D5F26D',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  genreRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  genreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#282B46',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  genreDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  genreText: {
    maxWidth: 80,
    color: '#F4F2ED',
    fontSize: 10,
    fontWeight: '600',
  },
  moreGenres: {
    color: '#BBC0D7',
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    color: '#9298B5',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textAlign: 'center',
    marginTop: 8,
  },
  hint: {
    maxWidth: 340,
    color: colors.textMuted,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
  },
  errorText: {
    width: '100%',
    maxWidth: 360,
    color: colors.error,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 10,
  },
  successText: {
    width: '100%',
    maxWidth: 360,
    color: '#236A48',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 10,
  },
  actions: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    marginTop: 14,
  },
  shareButton: {
    width: '100%',
    maxWidth: 260,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: '#D5F26D',
  },
  shareButtonText: {
    color: '#171A33',
    fontSize: 14,
    fontWeight: '800',
  },
  buttonMuted: {
    opacity: 0.45,
  },
});
