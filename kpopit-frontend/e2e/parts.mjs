// Splits the spec files into parts that take about the same time.

// Minutes per file, measured with every browser. Only the balance depends on them.
const MINUTES = {
  navigation: 7.3, calendar: 3.7, classic: 3.5, blurry: 2.7, inkit: 2.6, accounts: 2.2, content: 1.9, pixelated: 1.9,
  loading: 1.8, player: 1.6, rollover: 1.6, 'idols-navigation': 1.4, albums: 1.3, navbar: 1.2, transfer: 1, collections: 0.9,
  multiday: 0.9, 'inkit-multiday': 0.9, prerender: 0.8, email: 0.4, admin: 0.3, 'auth-provider': 0.2,
};
// A file missing above still runs: it counts as an average one.
const DEFAULT_MINUTES = 2;

/** The files of one part, e.g. "2/4". Longest first, each to the lightest part, so every file is in exactly one. */
export function filesOfPart(files, part) {
  const [index, total] = part.split('/').map(Number);
  if (!Number.isInteger(index) || !Number.isInteger(total) || index < 1 || index > total) {
    throw new Error(`Invalid part "${part}": expected something like 1/4.`);
  }

  const minutesOf = (file) => MINUTES[file.replace('.spec.ts', '')] ?? DEFAULT_MINUTES;
  const parts = Array.from({ length: total }, () => ({ minutes: 0, files: [] }));
  const longestFirst = [...files].sort((a, b) => minutesOf(b) - minutesOf(a) || a.localeCompare(b));

  for (const file of longestFirst) {
    const lightest = parts.reduce((best, candidate) => (candidate.minutes < best.minutes ? candidate : best));
    lightest.files.push(file);
    lightest.minutes += minutesOf(file);
  }

  return parts[index - 1].files.sort();
}
