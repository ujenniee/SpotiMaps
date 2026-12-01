import type { SupabaseClient } from '@supabase/supabase-js';
import type { MapPlace } from '../data/mockData';
import type { Database, FriendMapEvent } from '../types/database';
import { groupMapPlaces } from '../utils/groupMapPlaces.ts';

const HISTORY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const PAGE_SIZE = 500;

export class FriendMapUnavailableError extends Error {
  constructor() {
    super('This friend map is unavailable.');
    this.name = 'FriendMapUnavailableError';
  }
}

export type FriendMapRange = {
  from: string;
  to: string;
};

export async function fetchFriendMapPlaces(
  client: SupabaseClient<Database>,
  friendId: string,
  range?: FriendMapRange,
): Promise<MapPlace[]> {
  const to = range?.to ?? new Date().toISOString();
  const from = range?.from ?? new Date(Date.parse(to) - HISTORY_WINDOW_MS).toISOString();
  const rows: FriendMapEvent[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await client.rpc('get_friend_map', {
      p_friend_id: friendId,
      p_from: from,
      p_to: to,
      p_limit: PAGE_SIZE,
      p_offset: offset,
    });

    if (error) {
      if (error.code === '42501') {
        throw new FriendMapUnavailableError();
      }
      throw new Error(`Could not retrieve friend map: ${error.message}`);
    }
    if (!data) {
      throw new Error('Friend-map retrieval did not return a result.');
    }

    rows.push(...data);
    if (data.length < PAGE_SIZE) {
      break;
    }
  }

  return groupMapPlaces(rows);
}
