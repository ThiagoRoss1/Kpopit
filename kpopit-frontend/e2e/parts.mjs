// The E2E parts CI runs at the same time, one machine each. Related specs stay together,
// and the four take about the same time (9-11 minutes with every browser).
export const PARTS = {
  navigation: ['navigation', 'navbar', 'idols-navigation', 'prerender'],
  games: ['classic', 'blurry', 'pixelated', 'inkit'],
  daily: ['calendar', 'rollover', 'multiday', 'inkit-multiday', 'loading'],
  accounts: ['accounts', 'auth-provider', 'email', 'admin', 'transfer', 'player', 'collections', 'albums', 'content'],
};
// A spec missing above still runs, in the shortest part.
const DEFAULT_PART = 'daily';

const partOf = (file) => {
  const spec = file.replace('.spec.ts', '');
  return Object.keys(PARTS).find((part) => PARTS[part].includes(spec)) ?? DEFAULT_PART;
};

/** The spec files of one part, e.g. "games". Every file belongs to exactly one part. */
export function filesOfPart(files, part) {
  if (!Object.hasOwn(PARTS, part)) {
    throw new Error(`Invalid part "${part}": expected one of ${Object.keys(PARTS).join(', ')}.`);
  }

  return files.filter((file) => partOf(file) === part).sort();
}
