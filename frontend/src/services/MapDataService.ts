import type { SupabaseClient } from '@supabase/supabase-js';
import type { MapPlace } from '../data/mockData';
import type { Database, MatchedListeningEvent } from '../types/database';
import { getMatchedListeningHistory } from './MatchedListeningHistoryService.ts';
import { matchListeningLocations } from './ListeningMatchService.ts';
import { groupMapPlaces } from '../utils/groupMapPlaces.ts';

const HISTORY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const PAGE_SIZE = 500;

/** Load the signed-in user's matched plays from the most recent seven days. */
export async function fetchMapPlaces(client: SupabaseClient<Database>): Promise<MapPlace[]> {
  const to = new Date();
  const from = new Date(to.getTime() - HISTORY_WINDOW_MS);
  const range = { from: from.toISOString(), to: to.toISOString() };
  const rows: MatchedListeningEvent[] = [];

  await matchListeningLocations(client, range);

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await getMatchedListeningHistory(client, {
      ...range,
      limit: PAGE_SIZE,
      offset,
    });
    rows.push(...page);
    if (page.length < PAGE_SIZE) {
      break;
    }
  }

  return groupMapPlaces(rows.filter((row) => row.match_status === 'matched'));
}
