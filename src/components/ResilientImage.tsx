import { useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  fallbackTitle?: string;
  className?: string;
  iconName?: string;
}

export function ResilientImage({
  src,
  alt,
  fallbackTitle,
  className = 'w-full h-full object-cover',
  iconName = 'movie',
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full bg-gradient-to-br from-light-primary to-light-primary-container text-light-on-primary flex flex-col items-center justify-center p-gutter-md text-center gap-gutter-xs select-none"
      >
        <span className="material-symbols-outlined text-headline-lg opacity-80" aria-hidden="true">
          {iconName}
        </span>
        {fallbackTitle && (
          <span className="font-headline text-title-lg tracking-wide leading-tight">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
