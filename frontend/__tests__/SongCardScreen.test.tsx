import { render } from '@testing-library/react-native';
import SongCardScreen from '../src/screens/SongCardScreen';
import type { MapPlace } from '../src/data/mockData';

const place: MapPlace = {
  id: 'place-1',
  name: 'Test Place',
  area: 'Test Area',
  latitude: 0,
  longitude: 0,
  songs: [
    { title: 'Known Genre', artist: 'Artist A', genre: 'R&B', plays: 2 },
    { title: 'Missing Genre', artist: 'Artist B', genre: null, plays: 1 },
  ],
};

test('shows each song genre and labels missing genres as Other', async () => {
  const screen = await render(
    <SongCardScreen place={place} isExpanded onToggle={jest.fn()} onClose={jest.fn()} />,
  );

  expect(screen.getByText('R&B')).toBeTruthy();
  expect(screen.getByText('Other')).toBeTruthy();
});

test('keeps same-title songs with different genres and their play counts without duplicate keys', async () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

  try {
    const screen = await render(
      <SongCardScreen
        place={{
          ...place,
          songs: [
            { title: 'Shared song', artist: 'Same artist', genre: 'Pop', plays: 7 },
            { title: 'Shared song', artist: 'Same artist', genre: 'Jazz', plays: 4 },
          ],
        }}
        isExpanded
        onToggle={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(screen.getAllByText('Shared song')).toHaveLength(2);
    expect(screen.getByText('Pop')).toBeTruthy();
    expect(screen.getByText('Jazz')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('11')).toBeTruthy();
    expect(consoleError.mock.calls.filter((args) => (
      args.some((value) => typeof value === 'string' && /same key/i.test(value))
    ))).toEqual([]);
  } finally {
    consoleError.mockRestore();
  }
});
