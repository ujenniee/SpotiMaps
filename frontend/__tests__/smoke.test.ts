import { colors, getGenreColor, getReadableTextColor } from '../src/theme';

test('theme module exposes usable app colors and text contrast', () => {
  expect(colors.spotifyGreen).toMatch(/^#[0-9A-Fa-f]{6}$/);
  expect(getGenreColor('Pop')).toMatch(/^#[0-9A-Fa-f]{6}$/);
  expect(getReadableTextColor('#000000')).toBe('#FFFFFF');
  expect(getReadableTextColor('#FFFFFF')).toBe(colors.text);
});
