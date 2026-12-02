import type { MapPlace } from '../src/data/mockData';
import {
  getGenreBreakdown,
  getRankedSongs,
  getTopGenre,
  getTotalPlays,
} from '../src/utils/placeStats';

test('calculates place totals, genre shares, top genre, and ranked songs', () => {
  const place: MapPlace = {
    id: 'place-1',
    name: 'Example',
    area: 'Test',
    latitude: 47.65,
    longitude: -122.31,
    songs: [
      { title: 'A', artist: 'Artist', genre: 'Pop', plays: 0 },
      { title: 'B', artist: 'Artist', genre: 'Jazz', plays: 3 },
      { title: 'C', artist: 'Artist', genre: 'Pop', plays: 7 },
    ],
  };

  expect(getTotalPlays(place)).toBe(10);
  expect(getGenreBreakdown(place)).toEqual([
    { genre: 'Pop', plays: 7, percent: 70 },
    { genre: 'Jazz', plays: 3, percent: 30 },
  ]);
  expect(getTopGenre(place)).toBe('Pop');
  expect(getRankedSongs(place).map((song) => song.title)).toEqual(['C', 'B', 'A']);

  const emptyPlace = { ...place, songs: place.songs.map((song) => ({ ...song, plays: 0 })) };
  expect(getTotalPlays(emptyPlace)).toBe(0);
  expect(getGenreBreakdown(emptyPlace)[0]).toEqual({
    genre: 'Pop',
    plays: 0,
    percent: 0,
  });
});
