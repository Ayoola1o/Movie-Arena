import { MOVIE_ARENA_LOGO_URL } from '../data/movies';
import { ViewRoute } from '../types/arena';
import { ResilientImage } from './ResilientImage';

interface HeaderProps {
  currentView: ViewRoute;
  onNavigate: (view: ViewRoute) => void;
  downloadCount: number;
  watchlistCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

export function Header({
  currentView,
  onNavigate,
  downloadCount,
  watchlistCount,
  searchQuery,
  onSearchChange,
}: HeaderProps) {
  const searchPlaceholder =
    currentView === 'downloads'
      ? 'Search saved films...'
      : 'Search films, trailers, directors...';

  const navLinkClass = (active: boolean) =>
    active
      ? 'px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-lg whitespace-nowrap shrink-0 cursor-pointer'
      : 'px-gutter-md py-gutter-xs rounded-full text-light-on-surface-variant hover:bg-light-surface-container font-body text-label-lg transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-page-margin py-gutter-md flex items-center justify-between gap-gutter-lg">
        <div className="flex items-center gap-gutter-xl">
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="flex items-center gap-gutter-sm shrink-0 text-left cursor-pointer"
          >
            <div className="w-10 h-10 rounded overflow-hidden border border-light-outline-variant shrink-0">
              <ResilientImage
                src={MOVIE_ARENA_LOGO_URL}
                alt="Movie Arena logo"
                iconName="theaters"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="font-headline text-headline-md text-light-primary tracking-wide whitespace-nowrap">
              MOVIE ARENA
            </span>
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              aria-current={currentView === 'discover' ? 'page' : undefined}
              className={navLinkClass(currentView === 'discover')}
            >
              <span>Discover</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('watch')}
              aria-current={currentView === 'watch' ? 'page' : undefined}
              className={navLinkClass(currentView === 'watch')}
            >
              <span>Trailers &amp; Watch</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('downloads')}
              aria-current={currentView === 'downloads' ? 'page' : undefined}
              className={`inline-flex items-center gap-gutter-xs ${navLinkClass(currentView === 'downloads')}`}
            >
              <span>Downloads</span>
              <span className="px-gutter-sm py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md tabular-nums">
                {downloadCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              aria-current={currentView === 'admin' ? 'page' : undefined}
              className={navLinkClass(currentView === 'admin')}
            >
              <span>Admin</span>
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-gutter-md flex-1 justify-end">
          <form
            role="search"
            onSubmit={(e) => e.preventDefault()}
            className="flex items-center w-full max-w-sm rounded-full bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs focus-within:border-light-primary focus-within:bg-light-surface-container-lowest transition-colors duration-state-change"
          >
            <input
              type="search"
              aria-label={
                currentView === 'downloads'
                  ? 'Search offline downloads'
                  : 'Search movies and trailers'
              }
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent border-none focus:outline-none focus:ring-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant p-0"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange('')}
                className="inline-flex items-center justify-center p-gutter-xs rounded-full text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            ) : (
              <button
                type="submit"
                aria-label="Submit search"
                className="inline-flex items-center justify-center p-gutter-xs rounded-full text-light-primary hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  search
                </span>
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={() => onNavigate('downloads')}
            title={`Traveler Library (${watchlistCount} in watchlist)`}
            aria-label="Open Traveler Library Downloads"
            className="w-10 h-10 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
          >
            <span className="font-label text-label-md">TR</span>
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-gutter-xs px-page-margin pb-gutter-sm overflow-x-auto"
      >
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          aria-current={currentView === 'discover' ? 'page' : undefined}
          className={navLinkClass(currentView === 'discover')}
        >
          Discover
        </button>
        <button
          type="button"
          onClick={() => onNavigate('watch')}
          aria-current={currentView === 'watch' ? 'page' : undefined}
          className={navLinkClass(currentView === 'watch')}
        >
          Trailers &amp; Watch
        </button>
        <button
          type="button"
          onClick={() => onNavigate('downloads')}
          aria-current={currentView === 'downloads' ? 'page' : undefined}
          className={`inline-flex items-center gap-gutter-xs ${navLinkClass(currentView === 'downloads')}`}
        >
          <span>Downloads</span>
          <span className="px-gutter-sm py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md tabular-nums">
            {downloadCount}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('admin')}
          aria-current={currentView === 'admin' ? 'page' : undefined}
          className={navLinkClass(currentView === 'admin')}
        >
          Admin
        </button>
      </nav>
    </header>
  );
}
