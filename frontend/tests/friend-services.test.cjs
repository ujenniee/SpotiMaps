const assert = require('node:assert/strict');
const test = require('node:test');
const {
  acceptFriendRequest,
  fetchFriendRequests,
  fetchFriends,
  searchUsers,
  sendFriendRequest,
} = require('../src/services/FriendService.ts');
const {
  fetchFriendMapPlaces,
  FriendMapUnavailableError,
} = require('../src/services/FriendMapService.ts');

function friendMapRow(overrides = {}) {
  return {
    id: 'play-1',
    location_id: 'place-1',
    title: 'Song',
    artist: 'Artist',
    genre: 'Pop',
    latitude: 47.6,
    longitude: -122.3,
    listened_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

test('friend service maps request and friend RPC results', async () => {
  const calls = [];
  const client = {
    async rpc(name, args) {
      calls.push([name, args]);
      if (name === 'list_friend_requests') {
        return {
          data: [{
            id: 'request-1',
            other_user_id: 'user-1',
            username: 'alex',
            direction: 'incoming',
            created_at: '2026-01-01T00:00:00Z',
          }],
          error: null,
        };
      }
      return {
        data: [{ friend_id: 'user-2', username: 'sam', map_visible: true }],
        error: null,
      };
    },
  };

  const requests = await fetchFriendRequests(client);
  const friends = await fetchFriends(client);

  assert.equal(requests[0].id, 'request-1');
  assert.equal(requests[0].userId, 'user-1');
  assert.equal(requests[0].direction, 'incoming');
  assert.equal(friends[0].id, 'user-2');
  assert.equal(friends[0].mapVisible, true);
  assert.deepEqual(calls.map(([name]) => name), ['list_friend_requests', 'list_friends']);
});

test('friend service searches usernames and sends/accepts requests through RPCs', async () => {
  const calls = [];
  const client = {
    async rpc(name, args) {
      calls.push([name, args]);
      if (name === 'search_users') {
        return { data: [{ id: 'user-1', username: 'alex' }], error: null };
      }
      if (name === 'send_friend_request') {
        return { data: 'request-1', error: null };
      }
      return { data: true, error: null };
    },
  };

  assert.deepEqual(await searchUsers(client, ' alex '), [{ id: 'user-1', username: 'alex' }]);
  assert.equal(await sendFriendRequest(client, 'user-1'), 'request-1');
  assert.equal(await acceptFriendRequest(client, 'request-1'), true);
  assert.deepEqual(calls, [
    ['search_users', { p_username: 'alex' }],
    ['send_friend_request', { p_recipient_id: 'user-1' }],
    ['accept_friend_request', { p_request_id: 'request-1' }],
  ]);
});

test('blank username searches do not call the backend', async () => {
  let called = false;
  const client = { rpc: async () => { called = true; return { data: [], error: null }; } };

  assert.deepEqual(await searchUsers(client, '   '), []);
  assert.equal(called, false);
});

test('friend map groups nearby GPS samples, preserves distant stops, and hides private/non-friend distinction', async () => {
  const client = {
    async rpc(name, args) {
      assert.equal(name, 'get_friend_map');
      assert.equal(args.p_friend_id, 'friend-1');
      return {
        data: [
          friendMapRow(),
          friendMapRow({
            id: 'play-2',
            listened_at: '2026-01-01T00:01:00Z',
          }),
          friendMapRow({
            id: 'play-3',
            location_id: 'nearby-place',
            title: 'Nearby song',
            latitude: 47.60005,
            listened_at: '2026-01-01T00:02:00Z',
          }),
          friendMapRow({
            id: 'play-4',
            location_id: 'distant-place',
            title: 'Distant song',
            latitude: 47.61,
            listened_at: '2026-01-01T00:03:00Z',
          }),
        ],
        error: null,
      };
    },
  };

  const places = await fetchFriendMapPlaces(client, 'friend-1');
  assert.equal(places.length, 2);
  assert.equal(places[0].id, 'distant-place');
  assert.deepEqual(places[1], {
    id: 'place-1',
    name: 'Listening stop 2',
    area: 'Recorded GPS location',
    latitude: 47.6,
    longitude: -122.3,
    songs: [
      { title: 'Song', artist: 'Artist', genre: 'Pop', plays: 2 },
      { title: 'Nearby song', artist: 'Artist', genre: 'Pop', plays: 1 },
    ],
  });

  const deniedClient = {
    rpc: async () => ({ data: null, error: { code: '42501', message: 'Friend map unavailable.' } }),
  };
  await assert.rejects(
    fetchFriendMapPlaces(deniedClient, 'friend-1'),
    FriendMapUnavailableError,
  );

  await assert.rejects(
    fetchFriendMapPlaces({ rpc: async () => ({ data: null, error: { message: 'network unavailable' } }) }, 'friend-1'),
    /Could not retrieve friend map: network unavailable/,
  );
});

test('friend map groups nearby locations across pages and preserves the requested range', async () => {
  const fullPage = Array.from({ length: 500 }, (_, index) => friendMapRow({
    id: `recent-play-${index}`,
    location_id: `recent-place-${index}`,
    latitude: 47.60005,
    listened_at: '2026-01-01T00:01:00Z',
  }));
  const olderRow = friendMapRow({ id: 'oldest-play', title: 'Earlier song' });
  const range = { from: '2026-01-01T00:00:00Z', to: '2026-01-02T00:00:00Z' };
  const calls = [];
  const client = {
    rpc: async (name, args) => {
      assert.equal(name, 'get_friend_map');
      assert.equal(args.p_friend_id, 'friend-1');
      assert.equal(args.p_from, range.from);
      assert.equal(args.p_to, range.to);
      assert.equal(args.p_limit, 500);
      calls.push(args.p_offset);
      return { data: args.p_offset === 0 ? fullPage : [olderRow], error: null };
    },
  };

  assert.deepEqual(await fetchFriendMapPlaces(client, 'friend-1', range), [{
    id: 'place-1',
    name: 'Listening stop 1',
    area: 'Recorded GPS location',
    latitude: 47.6,
    longitude: -122.3,
    songs: [
      { title: 'Song', artist: 'Artist', genre: 'Pop', plays: 500 },
      { title: 'Earlier song', artist: 'Artist', genre: 'Pop', plays: 1 },
    ],
  }]);
  assert.deepEqual(calls, [0, 500]);
});
