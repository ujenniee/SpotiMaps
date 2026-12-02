const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const migrationsDirectory = path.resolve(__dirname, '../../supabase/migrations');

test('friend and listening migrations keep row ownership and participant checks enforced', () => {
  const friendMigration = fs.readFileSync(
    path.join(migrationsDirectory, '20261115000000_add_friend_relationships.sql'),
    'utf8',
  );
  const listeningMigration = fs.readFileSync(
    path.join(migrationsDirectory, '20261103000000_add_song_location_matching.sql'),
    'utf8',
  );

  assert.match(friendMigration, /ALTER TABLE public\.friendships ENABLE ROW LEVEL SECURITY/i);
  assert.match(friendMigration, /friendships_select_participant/i);
  assert.match(friendMigration, /friend_requests_select_participant/i);
  assert.match(friendMigration, /SECURITY DEFINER/i);
  assert.doesNotMatch(friendMigration, /GRANT ALL ON FUNCTION public\.get_friend_map[^;]*TO public/i);

  assert.match(listeningMigration, /SECURITY DEFINER/i);
  assert.match(listeningMigration, /GRANT EXECUTE ON FUNCTION public\.match_listening_locations/i);
  assert.match(listeningMigration, /GRANT EXECUTE ON FUNCTION public\.get_matched_listening_history/i);
});
