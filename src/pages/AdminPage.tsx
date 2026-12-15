import { useState } from 'react';
import { CrawlSource, CrawlStatusSummary, Movie } from '../types/arena';
import { ResilientImage } from '../components/ResilientImage';

interface AdminPageProps {
  movies: Movie[];
  sources: CrawlSource[];
  crawlStatus: CrawlStatusSummary;
  isCrawling: boolean;
  adminAuthenticated: boolean;
  adminNeedsSetup: boolean;
  adminConfiguredViaEnv: boolean;
  onAdminSetup: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onAdminLogin: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onAdminLogout: () => Promise<void>;
  onRunCrawl: (sourceId?: string) => Promise<{ ok: boolean; message: string }>;
  onAddSource: (payload: {
    name: string;
    url: string;
    mediaType: 'movies' | 'videos';
    crawlNow: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onToggleSource: (sourceId: string, enabled: boolean) => Promise<void>;
  onRemoveSource: (sourceId: string) => Promise<void>;
  onToggleAutoUpdate: (enabled: boolean) => Promise<void>;
  onWatchTrailer: (movie: Movie) => void;
  onOpenWatch: (movieId: string) => void;
}

export function AdminPage({
  movies,
  sources,
  crawlStatus,
  isCrawling,
  adminAuthenticated,
  adminNeedsSetup,
  adminConfiguredViaEnv,
  onAdminSetup,
  onAdminLogin,
  onAdminLogout,
  onRunCrawl,
  onAddSource,
  onToggleSource,
  onRemoveSource,
  onToggleAutoUpdate,
  onWatchTrailer,
  onOpenWatch,
}: AdminPageProps) {
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [mediaType, setMediaType] = useState<'movies' | 'videos'>('movies');
  const [crawlOnAdd, setCrawlOnAdd] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const crawledMovies = movies.filter((m) => m.isCrawled);

  const formatTimestamp = (iso: string | null | undefined) => {
    if (!iso) return 'Not yet synced';
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (adminNeedsSetup) {
      if (passcodeInput.length < 6) {
        setAuthError('Passcode must be at least 6 characters.');
        return;
      }
      if (passcodeInput !== confirmPasscodeInput) {
        setAuthError('Passcodes do not match.');
        return;
      }
      setIsAuthenticating(true);
      const res = await onAdminSetup(passcodeInput);
      setIsAuthenticating(false);
      if (!res.ok) {
        setAuthError(res.error ?? 'Setup failed.');
        return;
      }
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      return;
    }

    if (!passcodeInput) {
      setAuthError('Please enter the admin passcode.');
      return;
    }
    setIsAuthenticating(true);
    const res = await onAdminLogin(passcodeInput);
    setIsAuthenticating(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Invalid passcode.');
      return;
    }
    setPasscodeInput('');
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedbackMessage(null);

    if (!sourceUrl.trim()) {
      setFormError('Please enter a movie or video site URL.');
      return;
    }

    setIsAdding(true);
    const res = await onAddSource({
      name: sourceName.trim(),
      url: sourceUrl.trim(),
      mediaType,
      crawlNow: crawlOnAdd,
    });
    setIsAdding(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Unable to add source.');
      return;
    }

    setSourceName('');
    setSourceUrl('');
    setFeedbackMessage(
      crawlOnAdd
        ? 'Source added — Apify Crawlee is crawling through deep pages and links, and newly discovered films are added automatically.'
        : 'Source added to the daily automatic crawl schedule.'
    );
  };

  const handleManualSync = async (sourceId?: string) => {
    setFeedbackMessage(null);
    const res = await onRunCrawl(sourceId);
    setFeedbackMessage(res.message);
  };

  if (!adminAuthenticated) {
    return (
      <div className="max-w-lg mx-auto py-gutter-xl">
        <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-tertiary uppercase">
              /admin · Crawler Control
            </span>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {adminNeedsSetup ? 'Set Up Admin Passcode' : 'Admin Sign In'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {adminNeedsSetup
                ? 'Claim your Movie Arena admin passcode to manage Crawlee movie & video sources and trigger manual database updates.'
                : adminConfiguredViaEnv
                ? 'Enter the configured ADMIN_PASSCODE to access /admin source controls.'
                : 'Enter your admin passcode to manage Crawlee sources and daily sync settings.'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-passcode"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                {adminNeedsSetup ? 'CREATE ADMIN PASSCODE' : 'ADMIN PASSCODE'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                autoComplete={adminNeedsSetup ? 'new-password' : 'current-password'}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter passcode (min 6 characters)"
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>

            {adminNeedsSetup && (
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="admin-passcode-confirm"
                  className="font-label text-label-md text-light-on-surface-variant"
                >
                  CONFIRM PASSCODE
                </label>
                <input
                  id="admin-passcode-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </div>
            )}

            {authError && (
              <p role="alert" className="font-body text-body-sm text-light-error">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                lock_open
              </span>
              <span>
                {isAuthenticating
                  ? 'Verifying...'
                  : adminNeedsSetup
                  ? 'Save Passcode & Open Admin'
                  : 'Sign In to Admin'}
              </span>
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-section">
      {/* Admin Crawler & Daily Auto-Update Header */}
      <section
        aria-labelledby="admin-heading"
        className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-tertiary uppercase">
              /admin · Apify Crawlee Engine
            </span>
            <h1
              id="admin-heading"
              className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface"
            >
              Admin Source &amp; Crawl Control
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl text-pretty">
              Add and manage movie and video sources for Apify Crawlee. All crawled posters, YouTube trailers, and download links are automatically added to the Movie Arena catalog daily.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => void onToggleAutoUpdate(!crawlStatus.autoUpdateEnabled)}
              aria-pressed={crawlStatus.autoUpdateEnabled}
              className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border font-label text-label-md transition-colors cursor-pointer ${
                crawlStatus.autoUpdateEnabled
                  ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary-container'
                  : 'bg-light-surface-container text-light-on-surface border-light-outline-variant'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                schedule
              </span>
              <span>
                Daily Auto-Update: {crawlStatus.autoUpdateEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              disabled={isCrawling}
              onClick={() => void handleManualSync()}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                sync
              </span>
              <span>{isCrawling ? 'Crawling Sources...' : 'Run Crawlee Sync Now'}</span>
            </button>

            <button
              type="button"
              onClick={() => void onAdminLogout()}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md hover:bg-light-surface-container-high transition-colors cursor-pointer"
            >
              <span>Lock Admin</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-gutter-md border-t border-light-outline-variant">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              LAST AUTO / MANUAL SYNC
            </span>
            <span className="font-body text-title-md text-light-on-surface tabular-nums">
              {formatTimestamp(crawlStatus.lastCrawlAt)}
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              NEXT DAILY UPDATE
            </span>
            <span className="font-body text-title-md text-light-on-surface tabular-nums">
              {crawlStatus.autoUpdateEnabled
                ? formatTimestamp(crawlStatus.nextCrawlAt)
                : 'Auto-update paused'}
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              AUTO-ADDED CATALOG
            </span>
            <span className="font-body text-title-md text-light-on-surface tabular-nums">
              {movies.length} Total · {crawledMovies.length} Crawled
            </span>
          </div>
        </div>

        {feedbackMessage && (
          <div className="rounded-md bg-light-surface-container px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface">
              {feedbackMessage}
            </span>
            <button
              type="button"
              onClick={() => setFeedbackMessage(null)}
              className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Add Video/Movie Source + Sources List */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-xl items-start">
        <form
          onSubmit={handleAddSubmit}
          className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
        >
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-tertiary uppercase">
              Add Crawl Source
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Video &amp; Movie Source URL
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Add any public movie or video trailer page. Extracted items are automatically added to the database and Discover feed.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant">
              SOURCE TYPE
            </span>
            <div className="grid grid-cols-2 gap-gutter-xs" role="radiogroup" aria-label="Source content type">
              <button
                type="button"
                role="radio"
                aria-checked={mediaType === 'movies'}
                onClick={() => setMediaType('movies')}
                className={
                  mediaType === 'movies'
                    ? 'px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer'
                    : 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md hover:bg-light-surface-container-high cursor-pointer'
                }
              >
                Movies
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mediaType === 'videos'}
                onClick={() => setMediaType('videos')}
                className={
                  mediaType === 'videos'
                    ? 'px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer'
                    : 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md hover:bg-light-surface-container-high cursor-pointer'
                }
              >
                Videos &amp; Trailers
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="source-name" className="font-label text-label-md text-light-on-surface-variant">
              SOURCE NAME (OPTIONAL)
            </label>
            <input
              id="source-name"
              type="text"
              maxLength={80}
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="e.g. Festival Trailers Feed"
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="source-url" className="font-label text-label-md text-light-on-surface-variant">
              SOURCE URL
            </label>
            <input
              id="source-url"
              type="url"
              required
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://archive.org/details/..."
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary"
            />
          </div>

          <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
            <input
              type="checkbox"
              checked={crawlOnAdd}
              onChange={(e) => setCrawlOnAdd(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span className="font-body text-body-sm text-light-on-surface">
              Crawl &amp; auto-add films immediately
            </span>
          </label>

          {formError && (
            <p role="alert" className="font-body text-body-sm text-light-error">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={isAdding || isCrawling}
            className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add_link
            </span>
            <span>{isAdding ? 'Adding & Crawling...' : 'Add Source'}</span>
          </button>
        </form>

        {/* Active Sources List */}
        <div className="lg:col-span-2 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 className="font-headline text-headline-lg text-light-on-surface">
              Configured Crawl Sources ({sources.length})
            </h2>
          </div>

          <div className="flex flex-col gap-gutter-md">
            {sources.map((src) => (
              <article
                key={src.id}
                className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-xs min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <h3 className="font-body text-title-lg text-light-on-surface">
                      {src.name}
                    </h3>
                    <span
                      className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                        src.kind === 'popular'
                          ? 'bg-light-secondary-container text-light-on-secondary-container'
                          : 'bg-light-primary-container text-light-on-primary-container'
                      }`}
                    >
                      {src.kind === 'popular' ? 'POPULAR SITE' : 'CUSTOM SOURCE'}
                    </span>
                    <span className="px-gutter-sm py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm uppercase">
                      {src.mediaType === 'videos' ? 'VIDEOS' : 'MOVIES'}
                    </span>
                    {src.lastStatus === 'success' && (
                      <span className="px-gutter-sm py-0.5 rounded-full bg-success text-on-success font-label text-label-sm tabular-nums">
                        {src.itemsFound ?? 0} ADDED
                      </span>
                    )}
                    {src.lastStatus === 'error' && (
                      <span className="px-gutter-sm py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                        BLOCKED / ERROR
                      </span>
                    )}
                  </div>

                  <p className="font-label text-label-md text-light-on-surface-variant truncate">
                    {src.url}
                  </p>
                  {src.lastError && (
                    <p className="font-body text-body-sm text-light-error">{src.lastError}</p>
                  )}
                </div>

                <div className="flex items-center gap-gutter-sm shrink-0">
                  <button
                    type="button"
                    onClick={() => void onToggleSource(src.id, !src.enabled)}
                    className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md border cursor-pointer transition-colors ${
                      src.enabled
                        ? 'bg-light-surface-container text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-high'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
                    }`}
                  >
                    {src.enabled ? 'Enabled' : 'Paused'}
                  </button>

                  <button
                    type="button"
                    disabled={isCrawling}
                    onClick={() => void handleManualSync(src.id)}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>Crawl</span>
                  </button>

                  {src.kind === 'custom' && (
                    <button
                      type="button"
                      onClick={() => void onRemoveSource(src.id)}
                      aria-label={`Remove ${src.name}`}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        delete_outline
                      </span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Auto-Added Crawled Films Preview */}
      <section aria-labelledby="crawled-films-heading" className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
          <h2 id="crawled-films-heading" className="font-headline text-headline-lg text-light-on-surface">
            Auto-Added Crawled Films ({crawledMovies.length})
          </h2>
          <span className="font-label text-label-md text-light-on-surface-variant">
            Automatically published to Discover &amp; Watch
          </span>
        </div>

        {crawledMovies.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant" aria-hidden="true">
              travel_explore
            </span>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Click &ldquo;Run Crawlee Sync Now&rdquo; above or add your own source URL to fetch movie metadata, posters, YouTube trailers, and download links.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
            {crawledMovies.map((movie) => (
              <article
                key={movie.id}
                className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => onOpenWatch(movie.id)}
                    className="block w-full overflow-hidden rounded-md bg-light-surface-container-high aspect-video cursor-pointer"
                  >
                    <ResilientImage
                      src={movie.stillUrl || movie.posterUrl}
                      alt={`${movie.title} preview`}
                      fallbackTitle={movie.title}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-tertiary truncate">
                      {movie.sourceName ?? 'Crawled Source'}
                    </span>
                    <h3 className="font-body text-title-md text-light-on-surface line-clamp-2">
                      {movie.title}
                    </h3>
                    <p className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                      {movie.youtubeVideoId ? 'YouTube Trailer · ' : ''}
                      {movie.downloadLinks?.length ?? 0} Download Links
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => onOpenWatch(movie.id)}
                    className="flex-1 inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md hover:bg-light-primary-container transition-colors cursor-pointer"
                  >
                    Watch &amp; Download
                  </button>
                  {movie.youtubeVideoId && (
                    <button
                      type="button"
                      onClick={() => onWatchTrailer(movie)}
                      aria-label={`Play YouTube trailer for ${movie.title}`}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-secondary-container text-light-on-secondary-container cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        play_circle
                      </span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
