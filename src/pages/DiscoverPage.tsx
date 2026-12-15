import { useState } from 'react';
import { DownloadItem, GenreFilter, Movie, MovieReview } from '../types/arena';
import { ResilientImage } from '../components/ResilientImage';

interface DiscoverPageProps {
  movies: Movie[];
  reviews: MovieReview[];
  watchlistIds: string[];
  searchQuery: string;
  onClearSearch: () => void;
  downloads: DownloadItem[];
  onToggleWatchlist: (movieId: string) => void;
  onWatchTrailer: (movie: Movie) => void;
  onOpenWatch: (movieId: string) => void;
  onQuickDownload: (movie: Movie) => void;
  onOpenDownloads: () => void;
}

export function DiscoverPage({
  movies,
  reviews,
  watchlistIds,
  searchQuery,
  onClearSearch,
  downloads,
  onToggleWatchlist,
  onWatchTrailer,
  onOpenWatch,
  onQuickDownload,
  onOpenDownloads,
}: DiscoverPageProps) {
  const [activeFilter, setActiveFilter] = useState<GenreFilter>('all');

  const spotlightMovies = movies.filter((m) => m.isSpotlight);
  const crawledCount = movies.filter((m) => m.isCrawled).length;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Keep the exact 4-card default catalog grid when unfiltered; include spotlight films when searching or viewing watchlist.
  const baseCatalog =
    normalizedQuery || activeFilter === 'watchlist'
      ? movies
      : movies.filter((m) => m.inCatalogGrid || m.isCrawled);

  const getDownloadState = (movieId: string) =>
    downloads.find((d) => d.movieId === movieId);

  const getRatingStats = (movieId: string) => {
    const movieReviews = reviews.filter((r) => r.movieId === movieId);
    if (movieReviews.length === 0) return null;
    const avg =
      movieReviews.reduce((sum, r) => sum + r.rating, 0) / movieReviews.length;
    return { avg: avg.toFixed(1), count: movieReviews.length };
  };

  const filteredCatalog = baseCatalog.filter((movie) => {
    const dlState = getDownloadState(movie.id);
    const matchesFilter =
      activeFilter === 'all'
        ? true
        : activeFilter === 'offline'
        ? dlState?.status === 'ready'
        : activeFilter === 'watchlist'
        ? watchlistIds.includes(movie.id)
        : activeFilter === 'crawled'
        ? Boolean(movie.isCrawled)
        : movie.genre === activeFilter;

    if (!matchesFilter) return false;
    if (!normalizedQuery) return true;

    const haystack = `${movie.title} ${movie.director} ${movie.genre} ${movie.shortBlurb} ${movie.sourceName ?? ''}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const filterButtons: { id: GenreFilter; label: string; icon?: string }[] = [
    { id: 'all', label: 'All Films' },
    { id: 'sci-fi', label: 'Sci-Fi' },
    { id: 'thriller', label: 'Thriller' },
    { id: 'drama', label: 'Drama' },
    { id: 'offline', label: 'Offline Ready', icon: 'download_done' },
    { id: 'watchlist', label: `Watchlist (${watchlistIds.length})`, icon: 'bookmark' },
  ];

  if (crawledCount > 0) {
    filterButtons.push({ id: 'crawled', label: `Crawled (${crawledCount})`, icon: 'travel_explore' });
  }

  return (
    <div className="flex flex-col gap-section">
      {/* Section 1: Two-Column Featured Double Bill */}
      <section aria-labelledby="double-bill-heading" className="flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-tertiary uppercase">
              Tonight&apos;s Double Bill
            </span>
            <h1
              id="double-bill-heading"
              className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance"
            >
              Watch Trailers, Stream &amp; Download
            </h1>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md text-pretty">
            Curated festival premieres and international cinema ready for instant 4K streaming or compact offline travel downloads.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
          {spotlightMovies.map((movie) => {
            const isBookmarked = watchlistIds.includes(movie.id);
            const ratingStats = getRatingStats(movie.id);
            return (
              <article
                key={movie.id}
                className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-md">
                  <div
                    onClick={() => onWatchTrailer(movie)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onWatchTrailer(movie);
                      }
                    }}
                    aria-label={`Play ${movie.title} trailer`}
                    className="relative overflow-hidden rounded-md bg-light-surface-container-high aspect-video cursor-pointer group"
                  >
                    <ResilientImage
                      src={movie.stillUrl}
                      alt={`${movie.title} still`}
                      fallbackTitle={movie.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-gutter-xs">
                      {movie.spotlightBadge && (
                        <span
                          className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${
                            movie.spotlightBadgeTone === 'tertiary'
                              ? 'bg-light-tertiary text-light-on-tertiary'
                              : 'bg-light-secondary-container text-light-on-secondary-container'
                          }`}
                        >
                          {movie.spotlightBadge}
                        </span>
                      )}
                      <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-on-surface font-label text-label-md tabular-nums">
                        TRAILER {movie.trailerDurationLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <h2 className="font-headline text-headline-lg text-light-on-surface">
                        {movie.title}
                      </h2>
                      <span className="font-label text-label-md text-light-on-surface-variant tabular-nums shrink-0">
                        {movie.year} · {movie.durationLabel} · {movie.defaultSizeLabel}
                        {ratingStats ? ` · ★ ${ratingStats.avg}` : ''}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                      {movie.shortBlurb}
                    </p>
                  </div>
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => onWatchTrailer(movie)}
                      className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg transition-colors duration-state-change hover:bg-light-primary-container cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        play_circle
                      </span>
                      <span>Watch Trailer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWatch(movie.id)}
                      className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-body text-label-lg transition-colors duration-state-change hover:bg-light-surface-container cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        download
                      </span>
                      <span>Stream or Download</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleWatchlist(movie.id)}
                    aria-pressed={isBookmarked}
                    aria-label={
                      isBookmarked
                        ? `Remove ${movie.title} from watchlist`
                        : `Bookmark ${movie.title} to watchlist`
                    }
                    title={isBookmarked ? 'Saved in Watchlist' : 'Add to Watchlist'}
                    className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border font-label text-label-md transition-colors cursor-pointer ${
                      isBookmarked
                        ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary-container'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <span
                      className="material-symbols-outlined text-title-md"
                      aria-hidden="true"
                      style={{ fontVariationSettings: isBookmarked ? "'FILL' 1" : "'FILL' 0" }}
                    >
                      {isBookmarked ? 'bookmark' : 'bookmark_border'}
                    </span>
                    <span>{isBookmarked ? 'Watchlisted' : 'Watchlist'}</span>
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 2: Filter Chips + Catalog Grid */}
      <section aria-labelledby="catalog-heading" className="flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 id="catalog-heading" className="font-headline text-headline-lg text-light-on-surface">
              Streaming &amp; Offline Catalog
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Filter by genre, personal watchlist, or travel-ready download format.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm" role="group" aria-label="Genre filters">
            {filterButtons.map((btn) => {
              const isActive = activeFilter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveFilter(btn.id)}
                  className={
                    isActive
                      ? 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-md transition-colors duration-state-change cursor-pointer whitespace-nowrap'
                      : 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer whitespace-nowrap'
                  }
                >
                  {btn.icon && (
                    <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                      {btn.icon}
                    </span>
                  )}
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredCatalog.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant" aria-hidden="true">
              {activeFilter === 'watchlist' ? 'bookmark_border' : 'movie_off'}
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                {activeFilter === 'watchlist' && !normalizedQuery
                  ? 'Your watchlist is empty'
                  : 'No matching films found'}
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {activeFilter === 'watchlist' && !normalizedQuery
                  ? 'Bookmark any movie card to save it to your personal watchlist.'
                  : 'Try switching genre filters or clearing your search query.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                onClearSearch();
              }}
              className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              Show All Films
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
            {filteredCatalog.map((movie) => {
              const dlItem = getDownloadState(movie.id);
              const isReady = dlItem?.status === 'ready';
              const isActiveDl = dlItem?.status === 'downloading' || dlItem?.status === 'paused';
              const isBookmarked = watchlistIds.includes(movie.id);
              const ratingStats = getRatingStats(movie.id);

              return (
                <article
                  key={movie.id}
                  className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md transition-transform duration-card-hover ease-out hover:-translate-y-1"
                >
                  <div className="flex flex-col gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => onOpenWatch(movie.id)}
                      className="block w-full overflow-hidden rounded-md bg-light-surface-container-high aspect-[2/3] cursor-pointer text-left"
                    >
                      <ResilientImage
                        src={movie.posterUrl}
                        alt={`${movie.title} movie poster`}
                        fallbackTitle={movie.title}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between gap-gutter-xs">
                        <span className="font-label text-label-md text-light-primary tabular-nums truncate">
                          {movie.catalogBadgeLabel}
                        </span>
                        <span className="font-label text-label-md text-light-on-surface-variant tabular-nums shrink-0">
                          {movie.defaultSizeLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenWatch(movie.id)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        <h3 className="font-body text-title-lg text-light-on-surface">
                          {movie.title}
                        </h3>
                      </button>
                      <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {movie.durationLabel} · Trailer {movie.trailerDurationLabel}
                        {ratingStats ? ` · ★ ${ratingStats.avg}` : ''}
                      </p>
                    </div>
                  </div>

                  <footer className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => onOpenWatch(movie.id)}
                        className="flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
                      >
                        <span>Stream</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(movie.id)}
                        aria-pressed={isBookmarked}
                        aria-label={
                          isBookmarked
                            ? `Remove ${movie.title} from watchlist`
                            : `Bookmark ${movie.title} to watchlist`
                        }
                        title={isBookmarked ? 'Saved in Watchlist' : 'Bookmark to Watchlist'}
                        className={`inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer shrink-0 ${
                          isBookmarked
                            ? 'bg-light-secondary-container text-light-on-secondary-container'
                            : 'bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high'
                        }`}
                      >
                        <span
                          className="material-symbols-outlined text-title-md"
                          aria-hidden="true"
                          style={{ fontVariationSettings: isBookmarked ? "'FILL' 1" : "'FILL' 0" }}
                        >
                          {isBookmarked ? 'bookmark' : 'bookmark_border'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isReady || isActiveDl) {
                            onOpenDownloads();
                          } else {
                            onQuickDownload(movie);
                          }
                        }}
                        title={
                          isReady
                            ? 'Ready offline — View in Downloads'
                            : isActiveDl
                            ? `Downloading (${dlItem?.progressPercent}%) — View Queue`
                            : `Download ${movie.title}`
                        }
                        aria-label={
                          isReady
                            ? `${movie.title} downloaded — Open Downloads`
                            : isActiveDl
                            ? `${movie.title} downloading — Open Downloads`
                            : `Download ${movie.title}`
                        }
                        className={`inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer shrink-0 ${
                          isReady
                            ? 'bg-light-surface-container text-success hover:bg-light-surface-container-high'
                            : isActiveDl
                            ? 'bg-light-secondary-container text-light-on-secondary-container hover:opacity-90'
                            : 'bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high'
                        }`}
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          {isReady ? 'download_done' : isActiveDl ? 'downloading' : 'download'}
                        </span>
                      </button>
                    </div>

                    {movie.downloadLinks && movie.downloadLinks.length > 0 && (
                      <a
                        href={movie.downloadLinks[0].url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-between gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container text-light-primary font-label text-label-sm transition-colors"
                      >
                        <span className="truncate">{movie.downloadLinks[0].label}</span>
                        <span className="shrink-0">{movie.downloadLinks[0].format}</span>
                      </a>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
