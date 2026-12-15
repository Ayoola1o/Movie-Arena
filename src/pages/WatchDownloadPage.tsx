import { useEffect, useState } from 'react';
import {
  DownloadItem,
  Movie,
  MovieReview,
  PlaybackMode,
  QualityOption,
} from '../types/arena';
import { formatClockTime } from '../utils/formatTime';
import { ResilientImage } from '../components/ResilientImage';

interface WatchDownloadPageProps {
  movie: Movie;
  initialMode?: PlaybackMode;
  existingDownload?: DownloadItem;
  isBookmarked: boolean;
  reviews: MovieReview[];
  onToggleWatchlist: (movieId: string) => void;
  onSubmitReview: (
    movieId: string,
    payload: { author: string; rating: number; comment: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteReview: (movieId: string, reviewId: string) => Promise<void>;
  onBackToDiscover: () => void;
  onQueueDownload: (movie: Movie, quality: QualityOption) => void;
  onOpenDownloads: () => void;
}

export function WatchDownloadPage({
  movie,
  initialMode = 'trailer',
  existingDownload,
  isBookmarked,
  reviews,
  onToggleWatchlist,
  onSubmitReview,
  onDeleteReview,
  onBackToDiscover,
  onQueueDownload,
  onOpenDownloads,
}: WatchDownloadPageProps) {
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>(initialMode);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialMode === 'film' ? 848 : 42);
  const [subtitlesOn, setSubtitlesOn] = useState(true);
  const [streamRes, setStreamRes] = useState<'4K' | '1080p'>('4K');

  const recommendedQuality =
    movie.qualityOptions.find((q) => q.id === '1080p') ?? movie.qualityOptions[0];
  const [selectedQualityId, setSelectedQualityId] = useState<QualityOption['id']>(
    recommendedQuality.id
  );
  const [showToast, setShowToast] = useState(false);

  // Review submission state
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [authorInput, setAuthorInput] = useState<string>('');
  const [commentInput, setCommentInput] = useState<string>('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<boolean>(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);

  useEffect(() => {
    setPlaybackMode(initialMode);
    setIsPlaying(false);
    setCurrentTime(initialMode === 'film' ? 848 : 42);
    setShowToast(false);
    setSelectedQualityId('1080p');
    setReviewError(null);
    setReviewSuccess(false);
  }, [movie.id, initialMode]);

  const totalSeconds =
    playbackMode === 'trailer' ? movie.trailerDurationSeconds : movie.durationSeconds;

  const isYouTubeTrailerActive = playbackMode === 'trailer' && Boolean(movie.youtubeVideoId);

  useEffect(() => {
    if (!isPlaying || isYouTubeTrailerActive) return;
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        if (prev + 1 >= totalSeconds) {
          setIsPlaying(false);
          return totalSeconds;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, totalSeconds, isYouTubeTrailerActive]);

  const handleModeSwitch = (mode: PlaybackMode) => {
    setPlaybackMode(mode);
    setIsPlaying(false);
    setCurrentTime(mode === 'trailer' ? 42 : 848);
  };

  const selectedQuality =
    movie.qualityOptions.find((q) => q.id === selectedQualityId) ?? recommendedQuality;

  const progressPct = Math.min(100, Math.max(0, (currentTime / totalSeconds) * 100));

  const captions = playbackMode === 'trailer' ? movie.trailerCaptions : movie.filmCaptions;
  const captionIndex = Math.floor((currentTime / totalSeconds) * captions.length) % captions.length;
  const activeCaption = captions[captionIndex];

  const isOfflineFilmMode = playbackMode === 'film' && existingDownload?.status === 'ready';

  const statusText = isOfflineFilmMode
    ? `Playing Offline (${existingDownload.qualityLabel}) · Subtitles: ${subtitlesOn ? 'EN' : 'OFF'}`
    : isYouTubeTrailerActive
    ? 'YouTube Trailer Stream'
    : playbackMode === 'trailer'
    ? `Trailer Preview · Subtitles: ${subtitlesOn ? 'EN' : 'OFF'}`
    : `Streaming ${streamRes} HDR · Subtitles: ${subtitlesOn ? 'EN' : 'OFF'}`;

  const averageRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    setReviewSuccess(false);

    const trimmedComment = commentInput.trim();
    if (trimmedComment.length < 3) {
      setReviewError('Please enter at least 3 characters for your review.');
      return;
    }

    setIsSubmittingReview(true);
    const result = await onSubmitReview(movie.id, {
      author: authorInput.trim() || 'Traveler',
      rating: ratingInput,
      comment: trimmedComment,
    });
    setIsSubmittingReview(false);

    if (!result.ok) {
      setReviewError(result.error ?? 'Could not save review.');
      return;
    }

    setCommentInput('');
    setAuthorInput('');
    setRatingInput(5);
    setReviewSuccess(true);
  };

  const displayStarValue = hoverRating ?? ratingInput;

  return (
    <div className="flex flex-col gap-section">
      {/* Back breadcrumb + Title Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={onBackToDiscover}
          className="inline-flex items-center gap-gutter-xs text-light-primary hover:underline font-body text-label-lg cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Discover</span>
        </button>

        <div className="flex items-center gap-gutter-sm flex-wrap">
          <button
            type="button"
            onClick={() => onToggleWatchlist(movie.id)}
            aria-pressed={isBookmarked}
            className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border font-label text-label-md transition-colors cursor-pointer ${
              isBookmarked
                ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary-container'
                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            <span
              className="material-symbols-outlined text-title-md"
              aria-hidden="true"
              style={{ fontVariationSettings: isBookmarked ? "'FILL' 1" : "'FILL' 0" }}
            >
              {isBookmarked ? 'bookmark' : 'bookmark_border'}
            </span>
            <span>{isBookmarked ? 'Saved in Watchlist' : 'Add to Watchlist'}</span>
          </button>

          {existingDownload?.status === 'ready' && (
            <span className="px-gutter-md py-gutter-xs rounded-full bg-success text-on-success font-label text-label-md">
              READY OFFLINE
            </span>
          )}
          <span className="px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md">
            {movie.headerBadge}
          </span>
          <span className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md tabular-nums">
            {movie.year} · {movie.durationLabel}
          </span>
        </div>
      </div>

      {/* Player Stage + Download Format Selector */}
      <section
        aria-label="Video player and download options"
        className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-xl items-start"
      >
        {/* 2-Col Player Stage + Synopsis + Reviews */}
        <div className="lg:col-span-2 flex flex-col gap-gutter-lg">
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md shadow-sm flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-xs" role="tablist" aria-label="Playback mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={playbackMode === 'trailer'}
                  onClick={() => handleModeSwitch('trailer')}
                  className={
                    playbackMode === 'trailer'
                      ? 'px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer'
                      : 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md hover:bg-light-surface-container-high cursor-pointer'
                  }
                >
                  Trailer ({movie.trailerDurationLabel})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={playbackMode === 'film'}
                  onClick={() => handleModeSwitch('film')}
                  className={
                    playbackMode === 'film'
                      ? 'px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer'
                      : 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md hover:bg-light-surface-container-high cursor-pointer'
                  }
                >
                  Full Film ({movie.durationLabel})
                </button>
              </div>
              <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                {statusText}
              </span>
            </div>

            {isYouTubeTrailerActive && movie.youtubeVideoId ? (
              <div className="relative overflow-hidden rounded-md bg-black aspect-video">
                <iframe
                  title={`${movie.title} YouTube trailer`}
                  src={`https://www.youtube-nocookie.com/embed/${movie.youtubeVideoId}?rel=0`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <>
                <div className="relative overflow-hidden rounded-md bg-light-inverse-surface aspect-video select-none">
                  <ResilientImage
                    src={movie.stillUrl}
                    alt={`${movie.title} playback stage`}
                    fallbackTitle={movie.title}
                    className={`w-full h-full object-cover transition-transform duration-700 ${
                      isPlaying ? 'scale-[1.03]' : ''
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />

                  <div className="absolute inset-0 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        if (currentTime >= totalSeconds) {
                          setCurrentTime(0);
                        }
                        setIsPlaying((p) => !p);
                      }}
                      aria-label={isPlaying ? 'Pause video' : 'Play video'}
                      className="w-16 h-16 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shadow-lg transition-transform duration-state-change hover:scale-105 cursor-pointer"
                    >
                      <span
                        className="material-symbols-outlined text-headline-lg"
                        aria-hidden="true"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        {isPlaying ? 'pause' : 'play_arrow'}
                      </span>
                    </button>
                  </div>

                  {subtitlesOn && (isPlaying || currentTime > 0) && (
                    <div className="absolute bottom-4 left-4 right-4 flex justify-center pointer-events-none">
                      <p className="px-gutter-md py-gutter-xs rounded bg-black/75 text-white font-label text-label-md text-center max-w-xl">
                        {activeCaption}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-xs">
                  <div className="flex items-center gap-gutter-md flex-1 min-w-[220px]">
                    <span className="font-label text-label-md text-light-on-surface tabular-nums shrink-0">
                      {formatClockTime(currentTime)} /{' '}
                      {playbackMode === 'trailer'
                        ? movie.trailerDurationLabel
                        : formatClockTime(movie.durationSeconds)}
                    </span>
                    <div className="relative flex-1 h-2 rounded-full bg-light-surface-container-high overflow-hidden flex items-center">
                      <div
                        className="h-full rounded-full bg-light-primary transition-all duration-150"
                        style={{ width: `${progressPct}%` }}
                      />
                      <input
                        type="range"
                        aria-label="Seek video timeline"
                        min={0}
                        max={totalSeconds}
                        value={currentTime}
                        onChange={(e) => setCurrentTime(Number(e.target.value))}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => setSubtitlesOn((s) => !s)}
                      aria-pressed={subtitlesOn}
                      className={`font-label text-label-md px-gutter-sm py-0.5 rounded cursor-pointer transition-colors ${
                        subtitlesOn
                          ? 'bg-light-primary text-light-on-primary'
                          : 'text-light-on-surface-variant hover:bg-light-surface-container'
                      }`}
                    >
                      CC
                    </button>
                    <button
                      type="button"
                      onClick={() => setStreamRes((r) => (r === '4K' ? '1080p' : '4K'))}
                      className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                    >
                      {streamRes === '4K' ? '4K / 1080p' : '1080p / 4K'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Film Synopsis & Credits */}
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface">
                {movie.title}
              </h1>
              <p className="font-body text-title-md text-light-primary">
                Directed by {movie.director} · {movie.festivalNote}
              </p>
            </div>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
              {movie.fullSynopsis}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  LANGUAGE
                </span>
                <span className="font-body text-body-md text-light-on-surface">
                  {movie.languages}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  SUBTITLES
                </span>
                <span className="font-body text-body-md text-light-on-surface">
                  {movie.subtitles}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  AUDIO
                </span>
                <span className="font-body text-body-md text-light-on-surface">
                  {movie.audio}
                </span>
              </div>
            </div>
          </div>

          {/* User Ratings & Review Submission Section */}
          <section
            aria-labelledby="reviews-heading"
            className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-tertiary uppercase">
                  Audience Reception
                </span>
                <h2 id="reviews-heading" className="font-headline text-headline-md text-light-on-surface">
                  Ratings &amp; Reviews
                </h2>
              </div>

              <div className="flex items-center gap-gutter-sm">
                <div className="flex items-center gap-0.5 text-light-secondary">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const filled = averageRating ? Number(averageRating) >= star - 0.3 : false;
                    return (
                      <span
                        key={star}
                        className="material-symbols-outlined text-title-lg"
                        aria-hidden="true"
                        style={{ fontVariationSettings: filled ? "'FILL' 1" : "'FILL' 0" }}
                      >
                        star
                      </span>
                    );
                  })}
                </div>
                <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                  {averageRating ? `${averageRating} / 5.0` : 'No ratings yet'}
                </span>
                <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                  ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
                </span>
              </div>
            </div>

            {/* Review Form */}
            <form onSubmit={handleReviewSubmit} className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    YOUR RATING
                  </span>
                  <div className="flex items-center gap-gutter-xs" role="radiogroup" aria-label="Select star rating">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= displayStarValue;
                      return (
                        <button
                          key={star}
                          type="button"
                          role="radio"
                          aria-checked={ratingInput === star}
                          aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(null)}
                          onClick={() => setRatingInput(star)}
                          className="p-gutter-xs rounded-full hover:bg-light-surface-container transition-colors cursor-pointer"
                        >
                          <span
                            className={`material-symbols-outlined text-headline-sm ${
                              active ? 'text-light-secondary' : 'text-light-outline-variant'
                            }`}
                            aria-hidden="true"
                            style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}
                          >
                            star
                          </span>
                        </button>
                      );
                    })}
                    <span className="font-label text-label-md text-light-on-surface-variant tabular-nums ml-gutter-xs">
                      {ratingInput} / 5
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs flex-1 min-w-[200px] max-w-xs">
                  <label
                    htmlFor="reviewer-name"
                    className="font-label text-label-md text-light-on-surface-variant"
                  >
                    DISPLAY NAME
                  </label>
                  <input
                    id="reviewer-name"
                    type="text"
                    maxLength={60}
                    value={authorInput}
                    onChange={(e) => setAuthorInput(e.target.value)}
                    placeholder="Traveler"
                    className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="review-comment"
                  className="font-label text-label-md text-light-on-surface-variant"
                >
                  YOUR REVIEW
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={1000}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={`Share your thoughts on ${movie.title}...`}
                  className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary"
                />
              </div>

              {reviewError && (
                <p role="alert" className="font-body text-body-sm text-light-error">
                  {reviewError}
                </p>
              )}

              {reviewSuccess && (
                <p className="font-body text-body-sm text-success">
                  Thank you — your review has been published.
                </p>
              )}

              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    rate_review
                  </span>
                  <span>{isSubmittingReview ? 'Posting...' : 'Post Review'}</span>
                </button>
              </div>
            </form>

            {/* Reviews List */}
            <div className="flex flex-col divide-y divide-light-outline-variant border-t border-light-outline-variant">
              {reviews.length === 0 ? (
                <p className="py-gutter-md font-body text-body-md text-light-on-surface-variant">
                  Be the first viewer to rate and review {movie.title}.
                </p>
              ) : (
                reviews.map((review) => {
                  const dateLabel = new Date(review.createdAt).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  });
                  return (
                    <article key={review.id} className="py-gutter-md flex flex-col gap-gutter-xs">
                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                        <div className="flex items-center gap-gutter-sm flex-wrap">
                          <span className="font-body text-title-md text-light-on-surface">
                            {review.author}
                          </span>
                          <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                            {dateLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-gutter-sm">
                          <div
                            className="flex items-center gap-0.5 text-light-secondary"
                            aria-label={`${review.rating} out of 5 stars`}
                          >
                            {[1, 2, 3, 4, 5].map((star) => (
                              <span
                                key={star}
                                className="material-symbols-outlined text-title-md"
                                aria-hidden="true"
                                style={{
                                  fontVariationSettings:
                                    star <= review.rating ? "'FILL' 1" : "'FILL' 0",
                                }}
                              >
                                star
                              </span>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => void onDeleteReview(movie.id, review.id)}
                            aria-label={`Delete review by ${review.author}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              delete_outline
                            </span>
                          </button>
                        </div>
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                        {review.comment}
                      </p>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* 1-Col Travel Download Panel */}
        <aside className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-tertiary uppercase">
              Traveler Offline Pack
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Download Movie
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Pick a resolution to save {movie.title} to your device for offline playback.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-sm" role="radiogroup" aria-label="Download quality options">
            {movie.qualityOptions.map((option) => {
              const isSelected = option.id === selectedQualityId;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedQualityId(option.id)}
                  className={
                    isSelected
                      ? 'text-left rounded-md border-2 border-light-primary bg-light-surface-container-lowest p-gutter-md flex items-center justify-between gap-gutter-sm cursor-pointer'
                      : 'text-left rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container cursor-pointer transition-colors'
                  }
                >
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-body text-title-md text-light-on-surface">
                      {option.title}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {option.subtitle}
                    </span>
                  </div>
                  <span className="font-label text-label-md text-light-primary tabular-nums shrink-0">
                    {option.sizeLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onQueueDownload(movie, selectedQuality);
              setShowToast(true);
            }}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg transition-colors duration-state-change hover:bg-light-primary-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              download
            </span>
            <span>
              Download {selectedQuality.shortLabel} · {selectedQuality.sizeLabel}
            </span>
          </button>

          {/* Crawled download links embedded directly under the download button */}
          {movie.downloadLinks && movie.downloadLinks.length > 0 && (
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                Crawled Download Links
              </span>
              {movie.downloadLinks.map((dl, idx) => (
                <a
                  key={`${dl.url}-${idx}`}
                  href={dl.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between gap-gutter-sm rounded-full bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs hover:bg-light-surface-container text-light-on-surface font-body text-body-sm transition-colors"
                >
                  <span className="inline-flex items-center gap-gutter-xs min-w-0">
                    <span className="material-symbols-outlined text-title-md text-light-primary shrink-0" aria-hidden="true">
                      link
                    </span>
                    <span className="truncate">{dl.label}</span>
                  </span>
                  <span className="font-label text-label-sm text-light-primary shrink-0">
                    {dl.format}
                  </span>
                </a>
              ))}
            </div>
          )}

          {showToast && (
            <div className="rounded-md bg-light-surface-container p-gutter-md flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-xs text-success">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-body text-body-sm">Added to Offline Downloads</span>
              </div>
              <button
                type="button"
                onClick={onOpenDownloads}
                className="font-label text-label-md text-light-primary underline cursor-pointer shrink-0"
              >
                View Queue
              </button>
            </div>
          )}

          {movie.youtubeTrailerUrl && (
            <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                Crawled Trailer Source
              </span>
              <a
                href={movie.youtubeTrailerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between gap-gutter-sm rounded-full bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs hover:bg-light-surface-container text-light-on-surface font-body text-body-sm transition-colors"
              >
                <span className="truncate">Open YouTube Trailer</span>
                <span className="font-label text-label-sm text-light-primary shrink-0">YOUTUBE</span>
              </a>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
