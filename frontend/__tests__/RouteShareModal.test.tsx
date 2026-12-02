import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { PixelRatio, Platform, StyleSheet } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RouteShareModal from '../src/components/RouteShareModal';
import type { RouteSegment } from '../src/services/OnTheGoService';
import { getGenreColor } from '../src/theme';
import { STORY_SHARE_FORMAT } from '../src/utils/mapShareFormat';

type RouteShareModalProps = ComponentProps<typeof RouteShareModal>;
type RenderResult = Awaited<ReturnType<typeof render>>;

jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const takeSnapshot = jest.fn().mockResolvedValue('file://route-map.png');
  const MockMapView = React.forwardRef((props: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ takeSnapshot }));
    return React.createElement(
      View,
      {
        testID: props.testID,
        onMapLoaded: props.onMapLoaded,
        onMapReady: props.onMapReady,
      },
      props.children,
    );
  });
  return {
    __esModule: true,
    default: MockMapView,
    Polyline: ({ coordinates, strokeColor }: {
      coordinates: unknown;
      strokeColor: string;
    }) => React.createElement(View, {
      testID: 'route-export-polyline',
      accessibilityLabel: `${strokeColor}-${JSON.stringify(coordinates)}`,
    }),
    takeSnapshot,
  };
});

const takeMapSnapshot = jest.requireMock('react-native-maps').takeSnapshot as jest.Mock;

jest.mock('react-native-view-shot', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockViewShot = React.forwardRef((props: any, ref: any) => (
    React.createElement(View, { ...props, ref }, props.children)
  ));
  return {
    __esModule: true,
    default: MockViewShot,
    captureRef: jest.fn().mockResolvedValue('file://route-share.png'),
  };
});

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const routeSegments: RouteSegment[] = [
  {
    id: 'one-two',
    song: null,
    genre: 'Pop',
    coordinates: [
      { latitude: 47.65, longitude: -122.31 },
      { latitude: 47.66, longitude: -122.3 },
    ],
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  takeMapSnapshot.mockResolvedValue('file://route-map.png');
  (captureRef as jest.Mock).mockResolvedValue('file://route-share.png');
  (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
  (Sharing.shareAsync as jest.Mock).mockResolvedValue(undefined);
});

async function renderModal(props: RouteShareModalProps): Promise<RenderResult> {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 812 },
        insets: { top: 44, right: 0, bottom: 34, left: 0 },
      }}
    >
      <RouteShareModal {...props} />
    </SafeAreaProvider>,
  );
}

async function prepareRouteImage(screen: RenderResult) {
  if (screen.queryByTestId('route-export-native-preview')) {
    await act(async () => {
      fireEvent(screen.getByTestId('route-export-native-preview'), 'mapLoaded');
      await Promise.resolve();
    });
  }
  const image = await screen.findByTestId('route-export-snapshot');
  await act(async () => {
    fireEvent(image, 'load');
    await Promise.resolve();
  });
}

test('shares the route and genre key as an image through the native share sheet', async () => {
  const screen = await renderModal({
    visible: true,
    routeSegments,
    routeLegend: [{ genre: 'Pop', color: getGenreColor('Pop') }],
    onClose: jest.fn(),
  });

  expect(screen.getByText('GENRE KEY')).toBeTruthy();
  expect(screen.getByText('Pop')).toBeTruthy();
  expect(screen.getByLabelText(`${getGenreColor('Pop')}-${JSON.stringify(routeSegments[0].coordinates)}`)).toBeTruthy();
  const artworkFrame = StyleSheet.flatten(screen.getByTestId('route-share-artwork-preview').props.style);
  expect(artworkFrame.aspectRatio).toBeCloseTo(9 / 16);
  expect(artworkFrame.backgroundColor).toBe('#171A33');
  expect(StyleSheet.flatten(screen.getByLabelText('Share route image').props.style).backgroundColor).toBe('#D5F26D');

  await prepareRouteImage(screen);
  await fireEvent.press(screen.getByLabelText('Share route image'));

  await waitFor(() => {
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file://route-share.png', {
      dialogTitle: 'Share your SpotiMaps image',
      mimeType: 'image/png',
      UTI: 'public.png',
    });
  });
  const captureOptions = (captureRef as jest.Mock).mock.calls[0][1];
  const pixelRatio = Platform.OS === 'ios' ? PixelRatio.get() : 1;
  expect(STORY_SHARE_FORMAT).toMatchObject({
    width: 1080,
    height: 1920,
    artworkWidth: 360,
    artworkHeight: 640,
  });
  expect(captureOptions.width * pixelRatio).toBe(STORY_SHARE_FORMAT.width);
  expect(captureOptions.height * pixelRatio).toBe(STORY_SHARE_FORMAT.height);
  expect(captureOptions.width / captureOptions.height).toBeCloseTo(9 / 16);
  expect(await screen.findByText('Your On The Go map is ready to share.')).toBeTruthy();
});

test('reports route snapshot and native sharing failures', async () => {
  takeMapSnapshot.mockRejectedValueOnce(new Error('route snapshot failed'));
  const screen = await renderModal({
    visible: true,
    routeSegments,
    routeLegend: [{ genre: 'Pop', color: getGenreColor('Pop') }],
    onClose: jest.fn(),
  });

  await act(async () => {
    fireEvent(screen.getByTestId('route-export-native-preview'), 'mapLoaded');
    await Promise.resolve();
  });
  expect((await screen.findAllByText('route snapshot failed')).length).toBeGreaterThan(0);

  takeMapSnapshot.mockResolvedValueOnce('file://route-map.png');
  await fireEvent.press(screen.getByLabelText('Retry route image'));
  await prepareRouteImage(screen);

  (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);
  await fireEvent.press(screen.getByLabelText('Share route image'));
  expect(await screen.findByText('Sharing is not available on this device.')).toBeTruthy();
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
});
