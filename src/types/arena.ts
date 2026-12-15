export type ViewRoute = 'discover' | 'watch' | 'downloads' | 'admin';

export type GenreFilter =
  | 'all'
  | 'sci-fi'
  | 'thriller'
  | 'drama'
  | 'offline'
  | 'watchlist'
  | 'crawled';

export type PlaybackMode = 'trailer' | 'film';

export interface QualityOption {
  id: '4k' | '1080p' | '720p';
  title: string;
  shortLabel: string;
  subtitle: string;
  sizeLabel: string;
  sizeGb: number;
}

export interface DownloadLinkItem {
  label: string;
  url: string;
  format: string;
}

export interface Movie {
  id: string;
  title: string;
  year: number;
  durationLabel: string;
  durationSeconds: number;
  trailerDurationLabel: string;
  trailerDurationSeconds: number;
  genre: 'sci-fi' | 'thriller' | 'drama';
  catalogBadgeLabel: string;
  defaultSizeLabel: string;
  defaultSizeGb: number;
  director: string;
  festivalNote: string;
  shortBlurb: string;
  fullSynopsis: string;
  languages: string;
  subtitles: string;
  audio: string;
  headerBadge: string;
  spotlightBadge?: string;
  spotlightBadgeTone?: 'secondary' | 'tertiary';
  stillUrl: string;
  posterUrl: string;
  isSpotlight?: boolean;
  inCatalogGrid?: boolean;
  qualityOptions: QualityOption[];
  trailerCaptions: string[];
  filmCaptions: string[];
  youtubeTrailerUrl?: string;
  youtubeVideoId?: string;
  downloadLinks?: DownloadLinkItem[];
  sourceName?: string;
  sourceUrl?: string;
  isCrawled?: boolean;
  crawledAt?: string;
}

export type DownloadStatus = 'downloading' | 'paused' | 'ready';

export interface DownloadItem {
  movieId: string;
  qualityId: '4k' | '1080p' | '720p';
  qualityLabel: string;
  sizeLabel: string;
  sizeGb: number;
  status: DownloadStatus;
  progressPercent: number;
  subtitlesIncluded: string;
  addedAt: number;
  sourceDownloadUrl?: string;
}

export interface MovieReview {
  id: string;
  movieId: string;
  author: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CrawlSource {
  id: string;
  name: string;
  url: string;
  kind: 'popular' | 'custom';
  mediaType?: 'movies' | 'videos';
  enabled: boolean;
  lastCrawledAt?: string;
  lastStatus?: 'idle' | 'success' | 'error';
  lastError?: string;
  itemsFound?: number;
}

export interface CrawlStatusSummary {
  autoUpdateEnabled: boolean;
  intervalHours: number;
  lastCrawlAt: string | null;
  nextCrawlAt: string | null;
  isRunning: boolean;
  lastCrawlAddedCount: number;
  lastCrawlUpdatedCount: number;
}
