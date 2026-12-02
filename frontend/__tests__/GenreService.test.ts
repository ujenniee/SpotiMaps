import {
  searchArtist,
  selectGenre,
} from '../src/services/GenreService';

beforeEach(() => {
  jest.restoreAllMocks();
});

test('matches an artist by name and prefers a recognized genre family', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      artists: [
        { id: 'wrong', name: 'Someone Else' },
        { id: 'artist-1', name: 'The Example' },
      ],
    }),
  } as Response);

  await expect(searchArtist('  The Example  ')).resolves.toBe('artist-1');
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringContaining('artist%3A%22The%20Example%22'),
    expect.objectContaining({ headers: expect.any(Object) }),
  );

  expect(selectGenre([
    { name: 'totally unknown genre family', count: 20 },
    { name: 'pop', count: 10 },
  ])).toBe('pop');
  expect(selectGenre([
    { name: 'ambient', count: 20 },
  ])).toBe('ambient');
});
