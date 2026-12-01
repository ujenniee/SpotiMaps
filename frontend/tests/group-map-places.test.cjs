const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  groupMapPlaces,
  MAP_GROUP_RADIUS_METERS,
} = require('../src/utils/groupMapPlaces.ts');

const BASE_TIME = Date.parse('2026-11-25T12:00:00Z');
const METERS_PER_RADIAN = 6_371_000;

// Moving north along a meridian gives known surface distances in meters.
function play(sampleId, northMeters = 0, order = 0, overrides = {}) {
  return {
    id: `play-${sampleId}-${order}`,
    location_id: sampleId,
    latitude: northMeters / METERS_PER_RADIAN * 180 / Math.PI,
    longitude: 0,
    listened_at: new Date(BASE_TIME + order * 1000).toISOString(),
    title: `Song ${sampleId}`,
    artist: 'Artist',
    genre: 'Pop',
    ...overrides,
  };
}

function byId(places) {
  return new Map(places.map((place) => [place.id, place]));
}

function totalPlays(place) {
  return place.songs.reduce((total, song) => total + song.plays, 0);
}

test('defaults to fifty meters and accepts an explicit alternative radius', () => {
  assert.equal(MAP_GROUP_RADIUS_METERS, 50);
  const rows = [play('a'), play('b', 55, 1)];

  assert.equal(groupMapPlaces(rows).length, 2);
  assert.equal(groupMapPlaces(rows, 60).length, 1);

  for (const radius of [0, -1, NaN, Infinity, -Infinity]) {
    assert.throws(() => groupMapPlaces(rows, radius), RangeError);
  }
});

test('combines distinct sample IDs at the same coordinates into the existing place format', () => {
  const places = groupMapPlaces([play('b', 0, 1), play('a')]);

  assert.deepEqual(places, [{
    id: 'a',
    name: 'Listening stop 1',
    area: 'Recorded GPS location',
    latitude: 0,
    longitude: 0,
    songs: [
      { title: 'Song b', artist: 'Artist', genre: 'Pop', plays: 1 },
      { title: 'Song a', artist: 'Artist', genre: 'Pop', plays: 1 },
    ],
  }]);
});

test('includes the fifty-meter boundary and separates points outside it', () => {
  for (const [distance, expectedPlaces] of [
    [45, 1],
    [50, 1],
    [50.01, 2],
    [55, 2],
  ]) {
    assert.equal(
      groupMapPlaces([play('a'), play('b', distance, 1)]).length,
      expectedPlaces,
      `Point at ${distance} meters`,
    );
  }
});

test('uses longitude and latitude in the meter distance calculation', () => {
  const latitude = 60;
  const eastLongitude = (meters) =>
    meters / (METERS_PER_RADIAN * Math.cos(latitude * Math.PI / 180)) * 180 / Math.PI;
  const anchor = play('a', 0, 0, { latitude, longitude: 0 });

  assert.equal(groupMapPlaces([
    anchor,
    play('b', 0, 1, { latitude, longitude: eastLongitude(45) }),
  ]).length, 1);

  assert.equal(groupMapPlaces([
    anchor,
    play('b', 0, 1, { latitude, longitude: eastLongitude(55) }),
  ]).length, 2);
});

test('does not join a walking chain through another group member', () => {
  const places = byId(groupMapPlaces([
    play('a'),
    play('b', 40, 1),
    play('c', 80, 2),
  ]));

  assert.deepEqual([...places.keys()].sort(), ['a', 'c']);
  assert.deepEqual(places.get('a').songs.map((song) => song.title), ['Song b', 'Song a']);
  assert.equal(totalPlays(places.get('c')), 1);
});

test('keeps the original anchor position instead of moving to a mean', () => {
  const places = byId(groupMapPlaces([
    play('a'),
    play('b', 40, 1),
    play('c', 65, 2),
  ]));

  assert.equal(places.size, 2);
  assert.equal(places.get('a').latitude, 0);
  assert.equal(places.get('a').longitude, 0);
  assert.equal(totalPlays(places.get('a')), 2);
});

test('allows members on opposite sides of an anchor within its radius', () => {
  const places = groupMapPlaces([
    play('a'),
    play('b', -45, 1),
    play('c', 45, 2),
  ]);

  assert.equal(places.length, 1);
  assert.equal(places[0].id, 'a');
  assert.equal(places[0].latitude, 0);
  assert.equal(totalPlays(places[0]), 3);
});

test('chooses the nearest qualifying anchor without merging existing groups', () => {
  const places = byId(groupMapPlaces([
    play('a'),
    play('b', 90, 1),
    play('bridge', 50, 2),
  ]));

  assert.equal(places.size, 2);
  assert.equal(totalPlays(places.get('a')), 1);
  assert.deepEqual(places.get('b').songs.map((song) => song.title), ['Song bridge', 'Song b']);
});

test('breaks equal anchor distances by ID rather than creation order', () => {
  const places = byId(groupMapPlaces([
    play('z', -45),
    play('a', 45, 1),
    play('bridge', 0, 2),
  ]));

  assert.equal(places.size, 2);
  assert.equal(totalPlays(places.get('z')), 1);
  assert.equal(totalPlays(places.get('a')), 2);
});

test('uses the earliest associated play and stable ID ties independent of input order', () => {
  const rows = [
    play('a'),
    play('b', 30, 1),
    play('a', 0, 5),
    play('c', 125, 2),
  ];
  const expected = groupMapPlaces(rows);

  assert.deepEqual(groupMapPlaces([...rows].reverse()), expected);
  assert.deepEqual(groupMapPlaces([rows[2], rows[0], rows[3], rows[1]]), expected);
  assert.deepEqual(expected.map((place) => place.id), ['a', 'c']);
  assert.equal(totalPlays(expected[0]), 3);

  const simultaneous = [play('z'), play('a', 5)];
  assert.equal(groupMapPlaces(simultaneous)[0].id, 'a');
  assert.deepEqual(groupMapPlaces([...simultaneous].reverse()), groupMapPlaces(simultaneous));
});

test('newer nearby plays preserve marker identity and position', () => {
  const rows = [play('a'), play('b', 30, 1)];
  const before = groupMapPlaces(rows)[0];
  const after = groupMapPlaces([...rows, play('c', 45, 2)])[0];

  assert.equal(after.id, before.id);
  assert.equal(after.latitude, before.latitude);
  assert.equal(after.longitude, before.longitude);
  assert.equal(totalPlays(after), 3);
});

test('preserves all plays while keeping the existing genre-aware song summaries', () => {
  const places = groupMapPlaces([
    play('a', 0, 0, { title: ' Song ', artist: 'Artist', genre: 'Pop' }),
    play('b', 30, 1, { title: 'Song', artist: 'Artist', genre: ' Pop ' }),
    play('b', 30, 2, { title: 'Song', artist: 'Artist', genre: 'Rock' }),
    play('c', 45, 3, { title: 'Other', artist: '', genre: ' ' }),
  ]);

  assert.equal(places.length, 1);
  assert.equal(totalPlays(places[0]), 4);
  assert.deepEqual(places[0].songs, [
    { title: 'Song', artist: 'Artist', genre: 'Pop', plays: 2 },
    { title: 'Other', artist: 'Unknown artist', genre: null, plays: 1 },
    { title: 'Song', artist: 'Artist', genre: 'Rock', plays: 1 },
  ]);
});

test('ignores invalid rows without letting them choose anchors or increase counts', () => {
  const valid = play('valid', 0, 10);
  const invalidFields = [
    { location_id: null },
    { location_id: '' },
    { latitude: null },
    { latitude: undefined },
    { latitude: NaN },
    { latitude: Infinity },
    { latitude: 91 },
    { latitude: -91 },
    { longitude: null },
    { longitude: NaN },
    { longitude: Infinity },
    { longitude: 181 },
    { longitude: -181 },
    { listened_at: 'not a date' },
    { title: '   ' },
  ];
  const invalid = invalidFields.map((fields, index) => play(`invalid-${index}`, 0, 0, fields));

  assert.deepEqual(groupMapPlaces([...invalid, valid]), groupMapPlaces([valid]));
  assert.deepEqual(groupMapPlaces(invalid), []);
  assert.deepEqual(groupMapPlaces([]), []);
});

test('does not mutate the input rows or their array', () => {
  const rows = Object.freeze([
    Object.freeze(play('b', 30, 2, { title: ' Song ', genre: ' Pop ' })),
    Object.freeze(play('a')),
  ]);
  const original = structuredClone(rows);

  groupMapPlaces(rows);

  assert.deepEqual(rows, original);
});