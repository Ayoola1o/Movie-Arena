import fs from 'node:fs';
import path from 'node:path';
import { MOVIES } from '../src/data/movies.ts';
import type { CrawlSource, CrawlStatusSummary, Movie, MovieReview } from '../src/types/arena.ts';

export interface ArenaDatabase {
  movies: Movie[];
  reviews: MovieReview[];
  sources: CrawlSource[];
  crawlStatus: CrawlStatusSummary;
  adminCredential?: {
    salt: string;
    hash: string;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'arena-db.json');

export const DEFAULT_POPULAR_SOURCES: CrawlSource[] = [
  {
    id: 'popular-archive-feature-films',
    name: 'Internet Archive — Feature Films',
    url: 'https://archive.org/services/collection-rss.php?collection=feature_films',
    kind: 'popular',
    mediaType: 'movies',
    enabled: true,
    lastStatus: 'idle',
    itemsFound: 0,
  },
  {
    id: 'popular-archive-scifi',
    name: 'Internet Archive — Sci-Fi & Thrillers',
    url: 'https://archive.org/services/collection-rss.php?collection=SciFi_Horror',
    kind: 'popular',
    mediaType: 'movies',
    enabled: true,
    lastStatus: 'idle',
    itemsFound: 0,
  },
  {
    id: 'popular-archive-silent-films',
    name: 'Internet Archive — Classic & Silent Cinema',
    url: 'https://archive.org/services/collection-rss.php?collection=silent_films',
    kind: 'popular',
    mediaType: 'movies',
    enabled: true,
    lastStatus: 'idle',
    itemsFound: 0,
  },
  {
    id: 'popular-public-domain-movie',
    name: 'Public Domain Movie Catalog',
    url: 'https://publicdomainmovie.net/',
    kind: 'popular',
    mediaType: 'movies',
    enabled: true,
    lastStatus: 'idle',
    itemsFound: 0,
  },
];

const INITIAL_REVIEWS: MovieReview[] = [
  {
    id: 'rev-solaris-1',
    movieId: 'solaris-drift',
    author: 'Soren Lindqvist',
    rating: 5,
    comment:
      'Hypnotic sound design and crisp 4K HDR framing. The orbital relay sequences feel tactile and unhurried.',
    createdAt: '2026-12-01T14:20:00.000Z',
  },
  {
    id: 'rev-solaris-2',
    movieId: 'solaris-drift',
    author: 'Maya Alvarez',
    rating: 4,
    comment:
      'Downloaded the 1080p travel pack for a long flight—subtitles stayed perfectly synced throughout.',
    createdAt: '2026-12-06T09:45:00.000Z',
  },
  {
    id: 'rev-projectionist-1',
    movieId: 'the-last-projectionist',
    author: 'Julian Mercer',
    rating: 5,
    comment:
      'A genuine love letter to 35mm cinema booths. Every splice and reel change carries real emotional weight.',
    createdAt: '2026-12-04T19:10:00.000Z',
  },
  {
    id: 'rev-meridian-1',
    movieId: 'glass-meridian',
    author: 'Nadia Hoffman',
    rating: 4,
    comment:
      'Taut North Sea thriller with phenomenal hydrophone audio mix in 5.1 surround.',
    createdAt: '2026-12-05T16:30:00.000Z',
  },
  {
    id: 'rev-harbor-1',
    movieId: 'harbor-of-echoes',
    author: 'Claire Beaumont',
    rating: 5,
    comment:
      'Warm, sunlit Mediterranean cinematography. The 720p travel file looks remarkably sharp on a tablet.',
    createdAt: '2026-12-03T11:15:00.000Z',
  },
  {
    id: 'rev-neon-1',
    movieId: 'neon-courtyard',
    author: 'Kenji Watanabe',
    rating: 5,
    comment:
      'Rain-soaked Tokyo architectural photography meets a razor-sharp neo-noir mystery.',
    createdAt: '2026-12-08T21:00:00.000Z',
  },
];

function createSeedDatabase(): ArenaDatabase {
  return {
    movies: MOVIES.map((m) => ({ ...m })),
    reviews: INITIAL_REVIEWS.map((r) => ({ ...r })),
    sources: DEFAULT_POPULAR_SOURCES.map((s) => ({ ...s })),
    crawlStatus: {
      autoUpdateEnabled: true,
      intervalHours: 24,
      lastCrawlAt: null,
      nextCrawlAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      isRunning: false,
      lastCrawlAddedCount: 0,
      lastCrawlUpdatedCount: 0,
    },
  };
}

export function ensureDbDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDatabase(): ArenaDatabase {
  ensureDbDir();
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedDatabase();
    writeDatabase(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ArenaDatabase>;
    const seed = createSeedDatabase();
    const rawSources = Array.isArray(parsed.sources) && parsed.sources.length > 0 ? parsed.sources : seed.sources;
    const migratedSources = rawSources.map((src) => {
      if (src.id === 'popular-archive-feature-films' && src.url.includes('/details/feature_films')) {
        return { ...src, url: 'https://archive.org/services/collection-rss.php?collection=feature_films' };
      }
      if (src.id === 'popular-archive-scifi' && src.url.includes('/details/SciFi_Horror')) {
        return { ...src, url: 'https://archive.org/services/collection-rss.php?collection=SciFi_Horror' };
      }
      if (src.id === 'popular-blender-open-movies') {
        return {
          ...src,
          id: 'popular-archive-silent-films',
          name: 'Internet Archive — Classic & Silent Cinema',
          url: 'https://archive.org/services/collection-rss.php?collection=silent_films',
        };
      }
      return src;
    });
    return {
      movies: Array.isArray(parsed.movies) && parsed.movies.length > 0 ? parsed.movies : seed.movies,
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : seed.reviews,
      sources: migratedSources,
      crawlStatus: parsed.crawlStatus
        ? { ...seed.crawlStatus, ...parsed.crawlStatus, isRunning: false }
        : seed.crawlStatus,
      adminCredential: parsed.adminCredential,
    };
  } catch {
    const seed = createSeedDatabase();
    writeDatabase(seed);
    return seed;
  }
}

export function writeDatabase(db: ArenaDatabase): void {
  ensureDbDir();
  const tempPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_PATH);
}
