import { useEffect, useState } from 'react';
import { Movie } from '../types/arena';
import { formatClockTime } from '../utils/formatTime';
import { ResilientImage } from './ResilientImage';

interface TrailerModalProps {
  movie: Movie | null;
  onClose: () => void;
  onOpenWatch: (movieId: string) => void;
}

export function TrailerModal({ movie, onClose, onOpenWatch }: TrailerModalProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(42);
  const [subtitlesOn, setSubtitlesOn] = useState(true);

  useEffect(() => {
    if (!movie) return;
    setCurrentTime(Math.min(42, Math.floor(movie.trailerDurationSeconds * 0.3)));
    setIsPlaying(true);
    setSubtitlesOn(true);
  }, [movie]);

  useEffect(() => {
    if (!movie) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [movie, onClose]);

  useEffect(() => {
    if (!movie || !isPlaying || movie.youtubeVideoId) return;
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        if (prev + 1 >= movie.trailerDurationSeconds) {
          setIsPlaying(false);
          return movie.trailerDurationSeconds;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [movie, isPlaying]);

  if (!movie) return null;

  const captionIndex =
    Math.floor((currentTime / movie.trailerDurationSeconds) * movie.trailerCaptions.length) %
    movie.trailerCaptions.length;
  const activeCaption = movie.trailerCaptions[captionIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trailer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-light-inverse-surface/80 backdrop-blur-[2px] flex items-center justify-center p-gutter-lg"
    >
      <div className="w-full max-w-3xl rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md">
              {movie.youtubeVideoId ? 'YOUTUBE TRAILER' : 'OFFICIAL TRAILER'}
            </span>
            <h3
              id="trailer-modal-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {movie.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trailer"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {movie.youtubeVideoId ? (
          <div className="relative overflow-hidden rounded-lg bg-black aspect-video">
            <iframe
              title={`${movie.title} YouTube trailer`}
              src={`https://www.youtube-nocookie.com/embed/${movie.youtubeVideoId}?autoplay=1&rel=0`}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-lg bg-light-inverse-surface aspect-video select-none group">
            <ResilientImage
              src={movie.stillUrl}
              alt={`${movie.title} trailer preview frame`}
              fallbackTitle={movie.title}
              className={`w-full h-full object-cover transition-transform duration-700 ${
                isPlaying ? 'scale-[1.03] opacity-95' : 'opacity-85'
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />

            <div className="absolute inset-0 flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  if (currentTime >= movie.trailerDurationSeconds) {
                    setCurrentTime(0);
                  }
                  setIsPlaying((p) => !p);
                }}
                aria-label={isPlaying ? 'Pause trailer video' : 'Play trailer video'}
                className="w-16 h-16 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shadow-md cursor-pointer transition-transform duration-state-change hover:scale-105"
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

            {subtitlesOn && (
              <div className="absolute bottom-16 left-4 right-4 flex justify-center pointer-events-none">
                <p className="px-gutter-md py-gutter-xs rounded bg-black/75 text-white font-label text-label-md text-center max-w-xl">
                  {activeCaption}
                </p>
              </div>
            )}

            <div className="absolute bottom-3 left-3 right-3 rounded-full bg-light-surface-container-lowest/95 px-gutter-md py-gutter-xs flex items-center justify-between gap-gutter-md">
              <span className="font-label text-label-md text-light-on-surface tabular-nums shrink-0">
                {formatClockTime(currentTime)} / {movie.trailerDurationLabel}
              </span>

              <input
                type="range"
                aria-label="Seek trailer timeline"
                min={0}
                max={movie.trailerDurationSeconds}
                value={currentTime}
                onChange={(e) => setCurrentTime(Number(e.target.value))}
                className="flex-1 h-1.5 accent-light-primary cursor-pointer"
              />

              <button
                type="button"
                onClick={() => setSubtitlesOn((s) => !s)}
                className="font-label text-label-md text-light-primary hover:underline cursor-pointer shrink-0"
              >
                1080p HD · Subtitles {subtitlesOn ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Dir. {movie.director} · {movie.durationLabel} · {movie.festivalNote}
          </span>
          <div className="flex items-center gap-gutter-sm">
            {movie.youtubeTrailerUrl && (
              <a
                href={movie.youtubeTrailerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface font-body text-label-lg hover:bg-light-surface-container-high transition-colors"
              >
                <span>Open on YouTube</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWatch(movie.id);
              }}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              <span>Open Full Film &amp; Downloads</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
