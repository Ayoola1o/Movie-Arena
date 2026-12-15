import { TRAVEL_STORAGE_CAPACITY_GB } from '../data/movies';
import { DownloadItem, Movie } from '../types/arena';
import { ResilientImage } from '../components/ResilientImage';

interface OfflineDownloadsPageProps {
  movies: Movie[];
  downloads: DownloadItem[];
  searchQuery: string;
  onClearSearch: () => void;
  onBrowseFilms: () => void;
  onTogglePause: (movieId: string) => void;
  onRemoveDownload: (movieId: string) => void;
  onPlayOffline: (movieId: string) => void;
  onRestoreSampleQueue: () => void;
}

export function OfflineDownloadsPage({
  movies,
  downloads,
  searchQuery,
  onClearSearch,
  onBrowseFilms,
  onTogglePause,
  onRemoveDownload,
  onPlayOffline,
  onRestoreSampleQueue,
}: OfflineDownloadsPageProps) {
  const readyCount = downloads.filter((d) => d.status === 'ready').length;
  const downloadingCount = downloads.filter((d) => d.status === 'downloading').length;
  const pausedCount = downloads.filter((d) => d.status === 'paused').length;

  const totalUsedGb = downloads.reduce((sum, item) => sum + item.sizeGb, 0);
  const storagePct = Math.min(100, Math.round((totalUsedGb / TRAVEL_STORAGE_CAPACITY_GB) * 100));

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleDownloads = downloads.filter((item) => {
    if (!normalizedQuery) return true;
    const movie = movies.find((m) => m.id === item.movieId);
    if (!movie) return false;
    return `${movie.title} ${movie.director} ${item.qualityLabel}`
      .toLowerCase()
      .includes(normalizedQuery);
  });

  const statusParts: string[] = [];
  if (readyCount > 0) statusParts.push(`${readyCount} Ready Offline`);
  if (downloadingCount > 0) statusParts.push(`${downloadingCount} Downloading`);
  if (pausedCount > 0) statusParts.push(`${pausedCount} Paused`);
  const summarySuffix = statusParts.length > 0 ? ` · ${statusParts.join(', ')}` : '';

  return (
    <div className="flex flex-col gap-section">
      {/* Storage & Queue Header */}
      <section
        aria-labelledby="downloads-heading"
        className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-tertiary uppercase">
              Traveler Library
            </span>
            <h1
              id="downloads-heading"
              className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface"
            >
              Offline Downloads
            </h1>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onBrowseFilms}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface font-body text-label-lg hover:bg-light-surface-container-high transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add
              </span>
              <span>Browse More Films</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-md text-light-on-surface">
              {downloads.length} {downloads.length === 1 ? 'Film' : 'Films'} in Library
              {summarySuffix}
            </span>
            <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
              {totalUsedGb.toFixed(1)} GB / {TRAVEL_STORAGE_CAPACITY_GB.toFixed(1)} GB Travel Storage
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-light-surface-container-high overflow-hidden">
            <div
              className="h-full rounded-full bg-light-primary transition-all duration-300"
              style={{ width: `${Math.max(downloads.length > 0 ? 4 : 0, storagePct)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Download Queue & Saved Films */}
      <section aria-label="Saved and downloading films" className="flex flex-col gap-gutter-md">
        {visibleDownloads.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span
              className="material-symbols-outlined text-headline-lg text-light-on-surface-variant"
              aria-hidden="true"
            >
              download_for_offline
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                {normalizedQuery ? 'No saved films match your search' : 'Your offline library is empty'}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                {normalizedQuery
                  ? 'Clear your search query to view all saved and queued films.'
                  : 'Choose a film from Discover and pick a travel resolution to store it for offline playback.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
              {normalizedQuery ? (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
                >
                  Clear Search
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onBrowseFilms}
                    className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
                  >
                    Browse Films
                  </button>
                  <button
                    type="button"
                    onClick={onRestoreSampleQueue}
                    className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface font-body text-label-lg hover:bg-light-surface-container-high transition-colors cursor-pointer"
                  >
                    Restore Sample Queue
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          visibleDownloads.map((item) => {
            const movie = movies.find((m) => m.id === item.movieId);
            if (!movie) return null;

            const downloadedGb = ((item.sizeGb * item.progressPercent) / 100).toFixed(1);
            const remainingSeconds = Math.max(
              2,
              Math.round(((100 - item.progressPercent) / 32) * 42)
            );

            if (item.status !== 'ready') {
              const isPaused = item.status === 'paused';
              return (
                <article
                  key={item.movieId}
                  className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg"
                >
                  <div className="flex items-center gap-gutter-md flex-1 w-full">
                    <div className="w-16 h-24 rounded-md overflow-hidden shrink-0 bg-light-surface-container-high">
                      <ResilientImage
                        src={movie.posterUrl}
                        alt={`${movie.title} poster`}
                        fallbackTitle={movie.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex flex-col gap-gutter-xs flex-1">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <h2 className="font-body text-title-lg text-light-on-surface">
                          {movie.title}
                        </h2>
                        <span className="px-gutter-sm py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md tabular-nums">
                          {isPaused ? 'PAUSED' : 'DOWNLOADING'} · {item.progressPercent}%
                        </span>
                      </div>
                      <p className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                        {item.qualityLabel} · {downloadedGb} GB of {item.sizeLabel} ·{' '}
                        {isPaused ? 'Paused by traveler' : `${remainingSeconds}s remaining`}
                      </p>
                      <div className="w-full max-w-md h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                        <div
                          className="h-full rounded-full bg-light-primary transition-all duration-300"
                          style={{ width: `${item.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-stretch md:items-end gap-gutter-xs shrink-0">
                    <div className="flex items-center gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() => onTogglePause(item.movieId)}
                        className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-body text-label-lg hover:bg-light-surface-container-high transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          {isPaused ? 'play_arrow' : 'pause'}
                        </span>
                        <span>{isPaused ? 'Resume' : 'Pause'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveDownload(item.movieId)}
                        aria-label={`Cancel and remove ${movie.title} download`}
                        className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          delete_outline
                        </span>
                      </button>
                    </div>
                    {(item.sourceDownloadUrl || movie.downloadLinks?.[0]?.url) && (
                      <a
                        href={item.sourceDownloadUrl ?? movie.downloadLinks?.[0]?.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container font-label text-label-sm text-light-primary transition-colors"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          link
                        </span>
                        <span>Direct Crawled Download Link</span>
                      </a>
                    )}
                  </div>
                </article>
              );
            }

            return (
              <article
                key={item.movieId}
                className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg"
              >
                <div className="flex items-center gap-gutter-md flex-1">
                  <div className="w-16 h-24 rounded-md overflow-hidden shrink-0 bg-light-surface-container-high">
                    <ResilientImage
                      src={movie.posterUrl}
                      alt={`${movie.title} poster`}
                      fallbackTitle={movie.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <h2 className="font-body text-title-lg text-light-on-surface">
                        {movie.title}
                      </h2>
                      <span className="px-gutter-sm py-0.5 rounded-full bg-success text-on-success font-label text-label-md">
                        READY OFFLINE
                      </span>
                    </div>
                    <p className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                      {item.qualityLabel} · {item.sizeLabel} · {movie.durationLabel} ·{' '}
                      {item.subtitlesIncluded}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-stretch md:items-end gap-gutter-xs shrink-0">
                  <div className="flex items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => onPlayOffline(item.movieId)}
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        play_arrow
                      </span>
                      <span>Play Offline</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveDownload(item.movieId)}
                      aria-label={`Remove ${movie.title} from downloads`}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        delete_outline
                      </span>
                    </button>
                  </div>
                  {(item.sourceDownloadUrl || movie.downloadLinks?.[0]?.url) && (
                    <a
                      href={item.sourceDownloadUrl ?? movie.downloadLinks?.[0]?.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container font-label text-label-sm text-light-primary transition-colors"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        link
                      </span>
                      <span>Direct Crawled Download Link</span>
                    </a>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
