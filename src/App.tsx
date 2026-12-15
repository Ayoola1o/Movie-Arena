import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { TrailerModal } from './components/TrailerModal';
import { INITIAL_DOWNLOADS, MOVIES } from './data/movies';
import { AdminPage } from './pages/AdminPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { OfflineDownloadsPage } from './pages/OfflineDownloadsPage';
import { WatchDownloadPage } from './pages/WatchDownloadPage';
import {
  CrawlSource,
  CrawlStatusSummary,
  DownloadItem,
  Movie,
  MovieReview,
  PlaybackMode,
  QualityOption,
  ViewRoute,
} from './types/arena';

const DOWNLOADS_STORAGE_KEY = 'movie-arena-downloads-v1';
const WATCHLIST_STORAGE_KEY = 'movie-arena-watchlist-v1';

function loadInitialDownloads(): DownloadItem[] {
  try {
    const raw = window.localStorage.getItem(DOWNLOADS_STORAGE_KEY);
    if (!raw) return INITIAL_DOWNLOADS;
    const parsed = JSON.parse(raw) as DownloadItem[];
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_DOWNLOADS;
}

function loadInitialWatchlist(): string[] {
  try {
    const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    if (Array.isArray(parsed)) {
      return parsed.filter((id) => typeof id === 'string');
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

function getRouteFromLocation(): { view: ViewRoute; movieId?: string } {
  const path = window.location.pathname.toLowerCase();
  if (path === '/admin' || path.startsWith('/admin/')) {
    return { view: 'admin' };
  }
  if (path === '/downloads' || path.startsWith('/downloads/')) {
    return { view: 'downloads' };
  }
  if (path === '/watch' || path.startsWith('/watch/')) {
    const seg = window.location.pathname.split('/')[2];
    return { view: 'watch', movieId: seg || undefined };
  }
  return { view: 'discover' };
}

function getPathForRoute(view: ViewRoute, movieId?: string): string {
  if (view === 'admin') return '/admin';
  if (view === 'downloads') return '/downloads';
  if (view === 'watch') return movieId ? `/watch/${encodeURIComponent(movieId)}` : '/watch';
  return '/';
}

const DEFAULT_CRAWL_STATUS: CrawlStatusSummary = {
  autoUpdateEnabled: true,
  intervalHours: 24,
  lastCrawlAt: null,
  nextCrawlAt: null,
  isRunning: false,
  lastCrawlAddedCount: 0,
  lastCrawlUpdatedCount: 0,
};

export default function App() {
  const initialRoute = getRouteFromLocation();
  const [currentView, setCurrentView] = useState<ViewRoute>(initialRoute.view);
  const [selectedMovieId, setSelectedMovieId] = useState<string>(
    initialRoute.movieId ?? 'solaris-drift'
  );
  const [watchInitialMode, setWatchInitialMode] = useState<PlaybackMode>('trailer');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [trailerModalMovie, setTrailerModalMovie] = useState<Movie | null>(null);

  const [movies, setMovies] = useState<Movie[]>(MOVIES);
  const [reviews, setReviews] = useState<MovieReview[]>([]);
  const [sources, setSources] = useState<CrawlSource[]>([]);
  const [crawlStatus, setCrawlStatus] = useState<CrawlStatusSummary>(DEFAULT_CRAWL_STATUS);
  const [isCrawling, setIsCrawling] = useState(false);

  // Admin auth token held strictly in React memory (never persisted to localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminNeedsSetup, setAdminNeedsSetup] = useState<boolean>(false);
  const [adminConfiguredViaEnv, setAdminConfiguredViaEnv] = useState<boolean>(false);

  const [downloads, setDownloads] = useState<DownloadItem[]>(loadInitialDownloads);
  const [watchlistIds, setWatchlistIds] = useState<string[]>(loadInitialWatchlist);

  // Sync browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const next = getRouteFromLocation();
      setCurrentView(next.view);
      if (next.movieId) {
        setSelectedMovieId(next.movieId);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) return;
      const data = (await res.json()) as {
        movies?: Movie[];
        reviews?: MovieReview[];
        sources?: CrawlSource[];
        crawlStatus?: CrawlStatusSummary;
      };
      if (Array.isArray(data.movies) && data.movies.length > 0) setMovies(data.movies);
      if (Array.isArray(data.reviews)) setReviews(data.reviews);
      if (Array.isArray(data.sources)) setSources(data.sources);
      if (data.crawlStatus) {
        setCrawlStatus(data.crawlStatus);
        setIsCrawling(data.crawlStatus.isRunning);
      }
    } catch {
      // Keep current state if server unreachable
    }
  }, []);

  const fetchAdminStatus = useCallback(async (token: string | null) => {
    try {
      const res = await fetch('/api/admin/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        needsSetup: boolean;
        configuredViaEnv: boolean;
        authenticated: boolean;
      };
      setAdminNeedsSetup(Boolean(data.needsSetup));
      setAdminConfiguredViaEnv(Boolean(data.configuredViaEnv));
      if (!data.authenticated && token) {
        setAdminToken(null);
      }
    } catch {
      // Ignore transient status fetch failure
    }
  }, []);

  // Bootstrap database & refresh periodically (poll every 2.5s while a deep crawl is active)
  useEffect(() => {
    void fetchBootstrap();
    void fetchAdminStatus(adminToken);

    const intervalMs = isCrawling || crawlStatus.isRunning ? 2500 : 30000;
    const interval = window.setInterval(() => {
      void fetchBootstrap();
    }, intervalMs);

    return () => window.clearInterval(interval);
  }, [fetchBootstrap, fetchAdminStatus, adminToken, isCrawling, crawlStatus.isRunning]);

  // Persist downloads to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify(downloads));
    } catch {
      // Ignore storage write errors
    }
  }, [downloads]);

  // Persist personal watchlist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlistIds));
    } catch {
      // Ignore storage write errors
    }
  }, [watchlistIds]);

  // Real-time progress ticker for active downloads
  useEffect(() => {
    const hasActive = downloads.some((d) => d.status === 'downloading');
    if (!hasActive) return;

    const timer = window.setInterval(() => {
      setDownloads((prev) =>
        prev.map((item) => {
          if (item.status !== 'downloading') return item;
          const nextPct = Math.min(100, item.progressPercent + 2);
          return {
            ...item,
            progressPercent: nextPct,
            status: nextPct >= 100 ? 'ready' : 'downloading',
          };
        })
      );
    }, 1500);

    return () => window.clearInterval(timer);
  }, [downloads]);

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentView, selectedMovieId]);

  const selectedMovie =
    movies.find((m) => m.id === selectedMovieId) ?? movies[0] ?? MOVIES[0];

  const navigateWithHistory = (view: ViewRoute, movieId?: string) => {
    const nextPath = getPathForRoute(view, movieId);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    setCurrentView(view);
  };

  const handleNavigate = (view: ViewRoute) => {
    setSearchQuery('');
    if (view === 'watch') {
      setWatchInitialMode('trailer');
      navigateWithHistory('watch', selectedMovie.id);
      return;
    }
    if (view === 'admin') {
      void fetchAdminStatus(adminToken);
    }
    navigateWithHistory(view);
  };

  const handleOpenWatch = (movieId: string, mode: PlaybackMode = 'trailer') => {
    setSelectedMovieId(movieId);
    setWatchInitialMode(mode);
    setSearchQuery('');
    navigateWithHistory('watch', movieId);
  };

  const handleToggleWatchlist = (movieId: string) => {
    setWatchlistIds((prev) =>
      prev.includes(movieId)
        ? prev.filter((id) => id !== movieId)
        : [movieId, ...prev]
    );
  };

  const handleQueueDownload = (movie: Movie, quality: QualityOption) => {
    setDownloads((prev) => {
      const existing = prev.find((d) => d.movieId === movie.id);
      const subtitlesSummary = `${movie.subtitles.split(',').slice(0, 2).join('/').replace(/\s+/g, '')} Subtitles Included`;
      const sourceDownloadUrl = movie.downloadLinks?.[0]?.url;

      if (existing) {
        return prev.map((item) =>
          item.movieId === movie.id
            ? {
                ...item,
                qualityId: quality.id,
                qualityLabel: quality.shortLabel,
                sizeLabel: quality.sizeLabel,
                sizeGb: quality.sizeGb,
                status: 'downloading',
                progressPercent:
                  item.qualityId === quality.id && item.progressPercent < 100
                    ? item.progressPercent
                    : 12,
                subtitlesIncluded: subtitlesSummary,
                sourceDownloadUrl,
              }
            : item
        );
      }

      const newItem: DownloadItem = {
        movieId: movie.id,
        qualityId: quality.id,
        qualityLabel: quality.shortLabel,
        sizeLabel: quality.sizeLabel,
        sizeGb: quality.sizeGb,
        status: 'downloading',
        progressPercent: 12,
        subtitlesIncluded: subtitlesSummary,
        addedAt: Date.now(),
        sourceDownloadUrl,
      };

      return [newItem, ...prev];
    });
  };

  const handleQuickDownload = (movie: Movie) => {
    const recommended =
      movie.qualityOptions.find((q) => q.id === '1080p') ?? movie.qualityOptions[0];
    handleQueueDownload(movie, recommended);
  };

  const handleTogglePause = (movieId: string) => {
    setDownloads((prev) =>
      prev.map((item) => {
        if (item.movieId !== movieId) return item;
        if (item.status === 'downloading') {
          return { ...item, status: 'paused' };
        }
        if (item.status === 'paused') {
          return { ...item, status: 'downloading' };
        }
        return item;
      })
    );
  };

  const handleRemoveDownload = (movieId: string) => {
    setDownloads((prev) => prev.filter((item) => item.movieId !== movieId));
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if ((currentView === 'watch' || currentView === 'admin') && value.trim().length > 0) {
      navigateWithHistory('discover');
    }
  };

  const handleSubmitReview = async (
    movieId: string,
    payload: { author: string; rating: number; comment: string }
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/movies/${encodeURIComponent(movieId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        review?: MovieReview;
        error?: string;
      };
      if (!res.ok || !data.review) {
        return { ok: false, error: data.error ?? 'Failed to post review.' };
      }
      setReviews((prev) => [data.review!, ...prev]);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while saving review.' };
    }
  };

  const handleDeleteReview = async (movieId: string, reviewId: string) => {
    setReviews((prev) => prev.filter((r) => !(r.movieId === movieId && r.id === reviewId)));
    try {
      await fetch(
        `/api/movies/${encodeURIComponent(movieId)}/reviews/${encodeURIComponent(reviewId)}`,
        { method: 'DELETE' }
      );
    } catch {
      // Ignore network errors on optimistic delete
    }
  };

  const handleAdminSetup = async (passcode: string) => {
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error ?? 'Admin setup failed.' };
      }
      setAdminToken(data.token);
      setAdminNeedsSetup(false);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error during admin setup.' };
    }
  };

  const handleAdminLogin = async (passcode: string) => {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error ?? 'Invalid admin passcode.' };
      }
      setAdminToken(data.token);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error during sign in.' };
    }
  };

  const handleAdminLogout = async () => {
    const token = adminToken;
    setAdminToken(null);
    if (!token) return;
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Ignore logout failure
    }
  };

  const authHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) {
      headers.Authorization = `Bearer ${adminToken}`;
    }
    return headers;
  };

  const handleRunCrawl = async (sourceId?: string) => {
    setIsCrawling(true);
    try {
      const res = await fetch('/api/crawl', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ sourceId }),
      });
      if (res.status === 401) {
        setAdminToken(null);
        setIsCrawling(false);
        return { ok: false, message: 'Admin session expired. Please sign in again.' };
      }
      const data = (await res.json()) as {
        movies?: Movie[];
        sources?: CrawlSource[];
        crawlStatus?: CrawlStatusSummary;
        inProgress?: boolean;
        result?: { addedCount: number; updatedCount: number; errors: string[] };
      };
      if (Array.isArray(data.movies)) setMovies(data.movies);
      if (Array.isArray(data.sources)) setSources(data.sources);
      if (data.crawlStatus) setCrawlStatus(data.crawlStatus);

      const stillRunning = Boolean(data.inProgress || data.crawlStatus?.isRunning);
      setIsCrawling(stillRunning);

      if (stillRunning) {
        return {
          ok: true,
          message:
            'Deep multi-page Crawlee sync is running across catalog pages — newly extracted films are appearing live.',
        };
      }

      const added = data.result?.addedCount ?? 0;
      const updated = data.result?.updatedCount ?? 0;
      return {
        ok: true,
        message: `Crawlee sync finished: ${added} new ${added === 1 ? 'film' : 'films'} auto-added, ${updated} updated.`,
      };
    } catch {
      setIsCrawling(false);
      return {
        ok: false,
        message: 'Could not reach the Crawlee sync service.',
      };
    }
  };

  const handleAddSource = async (payload: {
    name: string;
    url: string;
    mediaType: 'movies' | 'videos';
    crawlNow: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      if (payload.crawlNow) setIsCrawling(true);
      const res = await fetch('/api/sources', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        setAdminToken(null);
        setIsCrawling(false);
        return { ok: false, error: 'Admin session expired. Please sign in again.' };
      }
      const data = (await res.json()) as {
        error?: string;
        movies?: Movie[];
        sources?: CrawlSource[];
        crawlStatus?: CrawlStatusSummary;
        inProgress?: boolean;
      };
      if (!res.ok) {
        setIsCrawling(false);
        return { ok: false, error: data.error ?? 'Failed to add source.' };
      }
      if (Array.isArray(data.sources)) setSources(data.sources);
      if (Array.isArray(data.movies)) setMovies(data.movies);
      if (data.crawlStatus) setCrawlStatus(data.crawlStatus);
      setIsCrawling(Boolean(data.inProgress || data.crawlStatus?.isRunning));
      return { ok: true };
    } catch {
      setIsCrawling(false);
      return { ok: false, error: 'Network error while adding source.' };
    }
  };

  const handleToggleSource = async (sourceId: string, enabled: boolean) => {
    setSources((prev) =>
      prev.map((s) => (s.id === sourceId ? { ...s, enabled } : s))
    );
    try {
      const res = await fetch(`/api/sources/${encodeURIComponent(sourceId)}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ enabled }),
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { sources?: CrawlSource[] };
        if (Array.isArray(data.sources)) setSources(data.sources);
      }
    } catch {
      // Ignore transient error
    }
  };

  const handleRemoveSource = async (sourceId: string) => {
    setSources((prev) => prev.filter((s) => s.id !== sourceId));
    try {
      const res = await fetch(`/api/sources/${encodeURIComponent(sourceId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.status === 401) {
        setAdminToken(null);
      }
    } catch {
      // Ignore transient error
    }
  };

  const handleToggleAutoUpdate = async (autoUpdateEnabled: boolean) => {
    setCrawlStatus((prev) => ({ ...prev, autoUpdateEnabled }));
    try {
      const res = await fetch('/api/crawl/settings', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ autoUpdateEnabled }),
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { crawlStatus?: CrawlStatusSummary };
        if (data.crawlStatus) setCrawlStatus(data.crawlStatus);
      }
    } catch {
      // Ignore transient error
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <Header
        currentView={currentView}
        onNavigate={handleNavigate}
        downloadCount={downloads.length}
        watchlistCount={watchlistIds.length}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-page-margin py-gutter-xl">
        {currentView === 'discover' && (
          <DiscoverPage
            movies={movies}
            reviews={reviews}
            watchlistIds={watchlistIds}
            searchQuery={searchQuery}
            onClearSearch={() => setSearchQuery('')}
            downloads={downloads}
            onToggleWatchlist={handleToggleWatchlist}
            onWatchTrailer={(movie) => setTrailerModalMovie(movie)}
            onOpenWatch={(movieId) => handleOpenWatch(movieId, 'trailer')}
            onQuickDownload={handleQuickDownload}
            onOpenDownloads={() => handleNavigate('downloads')}
          />
        )}

        {currentView === 'watch' && (
          <WatchDownloadPage
            movie={selectedMovie}
            initialMode={watchInitialMode}
            existingDownload={downloads.find((d) => d.movieId === selectedMovie.id)}
            isBookmarked={watchlistIds.includes(selectedMovie.id)}
            reviews={reviews.filter((r) => r.movieId === selectedMovie.id)}
            onToggleWatchlist={handleToggleWatchlist}
            onSubmitReview={handleSubmitReview}
            onDeleteReview={handleDeleteReview}
            onBackToDiscover={() => handleNavigate('discover')}
            onQueueDownload={handleQueueDownload}
            onOpenDownloads={() => handleNavigate('downloads')}
          />
        )}

        {currentView === 'downloads' && (
          <OfflineDownloadsPage
            movies={movies}
            downloads={downloads}
            searchQuery={searchQuery}
            onClearSearch={() => setSearchQuery('')}
            onBrowseFilms={() => handleNavigate('discover')}
            onTogglePause={handleTogglePause}
            onRemoveDownload={handleRemoveDownload}
            onPlayOffline={(movieId) => handleOpenWatch(movieId, 'film')}
            onRestoreSampleQueue={() => setDownloads(INITIAL_DOWNLOADS)}
          />
        )}

        {currentView === 'admin' && (
          <AdminPage
            movies={movies}
            sources={sources}
            crawlStatus={crawlStatus}
            isCrawling={isCrawling}
            adminAuthenticated={Boolean(adminToken)}
            adminNeedsSetup={adminNeedsSetup}
            adminConfiguredViaEnv={adminConfiguredViaEnv}
            onAdminSetup={handleAdminSetup}
            onAdminLogin={handleAdminLogin}
            onAdminLogout={handleAdminLogout}
            onRunCrawl={handleRunCrawl}
            onAddSource={handleAddSource}
            onToggleSource={handleToggleSource}
            onRemoveSource={handleRemoveSource}
            onToggleAutoUpdate={handleToggleAutoUpdate}
            onWatchTrailer={(movie) => setTrailerModalMovie(movie)}
            onOpenWatch={(movieId) => handleOpenWatch(movieId, 'trailer')}
          />
        )}
      </main>

      <Footer />

      <TrailerModal
        movie={trailerModalMovie}
        onClose={() => setTrailerModalMovie(null)}
        onOpenWatch={(movieId) => handleOpenWatch(movieId, 'trailer')}
      />
    </div>
  );
}
