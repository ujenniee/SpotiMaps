import type { MapPlace, Song } from '../data/mockData';
import type { MatchedListeningEvent } from '../types/database';

type ListeningRow = Pick<
  MatchedListeningEvent,
  'id' | 'location_id' | 'latitude' | 'longitude'
  | 'listened_at' | 'title' | 'artist' | 'genre'
>;

type Coordinate = { latitude: number; longitude: number };
type SamplePoint = Coordinate & {
  id: string; // GPS sample ID, rather than a playback ID.
  firstPlayedMs: number;
  latestPlayedMs: number;
  rows: ListeningRow[];
};
type Group = {
  anchor: SamplePoint;
  latestPlayedMs: number;
  rows: ListeningRow[];
};

export const MAP_GROUP_RADIUS_METERS = 10;

const compareIds = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

function distanceMeters(a: Coordinate, b: Coordinate): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const deltaLat = lat2 - lat1;
  const deltaLon = radians(b.longitude - a.longitude);
  const h = Math.sin(deltaLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
}

function createSongs(rows: readonly ListeningRow[]): Song[] {
  const songs = new Map<string, Song>();
  const ordered = [...rows].sort((a, b) =>
    Date.parse(b.listened_at) - Date.parse(a.listened_at)
    || compareIds(b.id, a.id));
  for (const row of ordered) {
    const title = row.title.trim();
    const artist = row.artist || 'Unknown artist';
    const genre = row.genre?.trim() || null;
    const key = JSON.stringify([title, artist, genre]);
    const existing = songs.get(key);
    if (existing) {
      existing.plays += 1;
    } else {
      songs.set(key, { title, artist, genre, plays: 1 });
    }
  }
  return [...songs.values()].sort((a, b) => b.plays - a.plays);
}

/** Group matched plays around fixed GPS anchors, preserving the existing map model. */
export function groupMapPlaces(
  rows: readonly ListeningRow[],
  radiusMeters = MAP_GROUP_RADIUS_METERS,
): MapPlace[] {
  if (!Number.isFinite(radiusMeters) || radiusMeters <= 0) {
    throw new RangeError('radiusMeters must be finite and greater than zero.');
  }

  // Compare each GPS sample once, while retaining every associated playback.
  const samples = new Map<string, SamplePoint>();
  for (const row of rows) {
    const latitude = row.latitude;
    const longitude = row.longitude;
    const playedMs = Date.parse(row.listened_at);
    if (!row.location_id || !row.title.trim()
      || typeof latitude !== 'number' || !Number.isFinite(latitude)
      || latitude < -90 || latitude > 90
      || typeof longitude !== 'number' || !Number.isFinite(longitude)
      || longitude < -180 || longitude > 180
      || !Number.isFinite(playedMs)) {
      continue;
    }

    const sample = samples.get(row.location_id);
    if (sample) {
      sample.rows.push(row);
      sample.firstPlayedMs = Math.min(sample.firstPlayedMs, playedMs);
      sample.latestPlayedMs = Math.max(sample.latestPlayedMs, playedMs);
    } else {
      samples.set(row.location_id, {
        id: row.location_id,
        latitude,
        longitude,
        firstPlayedMs: playedMs,
        latestPlayedMs: playedMs,
        rows: [row],
      });
    }
  }

  // Oldest-first seeds preserve anchors when ordinary newer plays arrive.
  const orderedSamples = [...samples.values()].sort((a, b) =>
    a.firstPlayedMs - b.firstPlayedMs || compareIds(a.id, b.id));
  const groups: Group[] = [];
  for (const sample of orderedSamples) {
    let nearest: Group | undefined;
    let nearestDistance = Infinity;
    for (const group of groups) {
      const distance = distanceMeters(sample, group.anchor);
      if (distance <= radiusMeters
        && (nearest === undefined || distance < nearestDistance
          || (distance === nearestDistance
            && compareIds(group.anchor.id, nearest.anchor.id) < 0))) {
        nearest = group;
        nearestDistance = distance;
      }
    }
    if (nearest) {
      // Joining samples do not move the anchor or extend the group's reach.
      nearest.rows.push(...sample.rows);
      nearest.latestPlayedMs = Math.max(nearest.latestPlayedMs, sample.latestPlayedMs);
    } else {
      groups.push({
        anchor: sample,
        latestPlayedMs: sample.latestPlayedMs,
        rows: [...sample.rows],
      });
    }
  }

  return groups.sort((a, b) =>
    b.latestPlayedMs - a.latestPlayedMs || compareIds(a.anchor.id, b.anchor.id)
  ).map((group, index) => ({
    id: group.anchor.id,
    name: `Listening stop ${index + 1}`,
    area: 'Recorded GPS location',
    latitude: group.anchor.latitude,
    longitude: group.anchor.longitude,
    songs: createSongs(group.rows),
  }));
}
