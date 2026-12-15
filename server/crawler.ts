import { CheerioCrawler, Configuration, log } from 'crawlee';
import type { CrawlSource, DownloadLinkItem, Movie } from '../src/types/arena.ts';
import { readDatabase, writeDatabase } from './db.ts';
import {
  extractYouTubeVideoId,
  sanitizeHttpUrl,
  validatePublicHttpUrl,
} from './urlSafety.ts';

log.setLevel(log.LEVELS.WARNING);

interface ExtractedMovieCandidate {
  title: string;
  description: string;
  imageUrl?: string;
  youtubeTrailerUrl?: string;
  youtubeVideoId?: string;
  downloadLinks: DownloadLinkItem[];
  director?: string;
  year?: number;
  durationLabel?: string;
  sourcePageUrl: string;
}

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function inferGenre(text: string): Movie['genre'] {
  const lower = text.toLowerCase();
  if (/(sci-fi|science fiction|space|orbit|robot|alien|cyber|future|cosmos|planet)/.test(lower)) {
    return 'sci-fi';
  }
  if (/(thriller|mystery|noir|suspense|horror|crime|detective|chase|action)/.test(lower)) {
    return 'thriller';
  }
  return 'drama';
}

function cleanMovieTitle(raw: string): string {
  return raw
    .replace(/^(?:DOWNLOAD\s*[:\-]?\s*)/i, '')
    .replace(/\s*\|\s*(?:Download\s+(?:Hollywood|Asian|Korean|Bollywood|Nollywood|Philippine|Chinese)?\s*Movie.*|Public Domain Movies.*|Internet Archive.*)/i, '')
    .replace(/\s*[-|•:]\s*(?:Internet Archive|Free Download|Borrow, and Streaming|YouTube|IMDb|TMDb|Blender Studio|TheNkiri\s*\.?com|Nkiri.*).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isGenericSiteTitle(title: string, hostname: string): boolean {
  const lower = title.toLowerCase();
  const hostCore = hostname.replace(/^www\./, '').split('.')[0];
  return (
    !lower ||
    lower === 'public domain movies' ||
    lower === 'internet archive' ||
    lower.startsWith('nkiri ||') ||
    lower.includes('movies page') ||
    lower === hostCore
  );
}

function isLikelyDecorativeImage(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes('favicon') ||
    lower.includes('logo') ||
    lower.includes('avatar') ||
    lower.includes('icon') ||
    lower.includes('sprite') ||
    lower.includes('dramakey-ad') ||
    lower.endsWith('.svg') ||
    lower.endsWith('.gif')
  );
}

function isBlockedUtilityUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    /\.(jpg|jpeg|png|webp|gif|svg|ico|css|js|woff2?|ttf|eot|pdf|xml|sqlite)(\?|$)/.test(lower) ||
    /\/(wp-content|wp-json|wp-admin|wp-includes|feed|comments|xmlrpc\.php|login|register|account|cart|checkout|search)\b/.test(
      lower
    ) ||
    /\/(how-to-download|cant-download|contact|about|privacy|terms|dmca|faq)\b/.test(lower)
  );
}

function isPaginationUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    /\/page\/\d+\/?(\?.*)?$/.test(lower) ||
    /[?&](page|paged|p)=\d+/.test(lower) ||
    /\/page-\d+\/?$/.test(lower)
  );
}

function isCategoryOrMenuUrl(url: string): boolean {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    return (
      /\/(category|categories|genre|genres|tag|tags)\//.test(pathname) ||
      /\/(movies-menu|feature_movies|comedy_movies|drama_and_romance|science_fiction_and_horror|cartoons|hollywood-movies|asian-movies|korean-movies|bollywood-movies|nollywood-movies|tv-series|latest-movies)\/?$/.test(
        pathname
      )
    );
  } catch {
    return false;
  }
}

function buildCrawledMovie(
  candidate: ExtractedMovieCandidate,
  source: CrawlSource,
  existing?: Movie
): Movie {
  const cleanTitle = cleanMovieTitle(candidate.title);
  const genre = existing?.genre ?? inferGenre(`${cleanTitle} ${candidate.description}`);
  const id = existing?.id ?? `crawled-${slugifyTitle(cleanTitle) || Date.now().toString(36)}`;
  const year = candidate.year ?? existing?.year ?? 2025;
  const durationLabel = candidate.durationLabel ?? existing?.durationLabel ?? '1h 45m';

  const bestImage = candidate.imageUrl ?? existing?.posterUrl ?? '';
  const stillImage = candidate.imageUrl ?? existing?.stillUrl ?? bestImage;

  const mergedDownloads: DownloadLinkItem[] = [];
  const seenDownloadUrls = new Set<string>();
  for (const link of [...candidate.downloadLinks, ...(existing?.downloadLinks ?? [])]) {
    if (!seenDownloadUrls.has(link.url)) {
      seenDownloadUrls.add(link.url);
      mergedDownloads.push(link);
    }
  }

  const youtubeVideoId = candidate.youtubeVideoId ?? existing?.youtubeVideoId;
  const youtubeTrailerUrl =
    candidate.youtubeTrailerUrl ??
    (youtubeVideoId ? `https://www.youtube.com/watch?v=${youtubeVideoId}` : existing?.youtubeTrailerUrl);

  const genreLabel = genre.toUpperCase();
  const hasDownload = mergedDownloads.length > 0;
  const defaultQualityLabel = hasDownload ? mergedDownloads[0].format.toUpperCase() : 'HD';

  return {
    id,
    title: existing?.title ?? cleanTitle,
    year,
    durationLabel,
    durationSeconds: existing?.durationSeconds ?? 6300,
    trailerDurationLabel: existing?.trailerDurationLabel ?? '02:00',
    trailerDurationSeconds: existing?.trailerDurationSeconds ?? 120,
    genre,
    catalogBadgeLabel: existing?.catalogBadgeLabel ?? `${genreLabel} · ${defaultQualityLabel}`,
    defaultSizeLabel: existing?.defaultSizeLabel ?? '1.2 GB',
    defaultSizeGb: existing?.defaultSizeGb ?? 1.2,
    director: candidate.director ?? existing?.director ?? source.name,
    festivalNote: existing?.festivalNote ?? `Crawled via ${source.name}`,
    shortBlurb:
      existing?.shortBlurb ??
      (candidate.description.length > 165
        ? `${candidate.description.slice(0, 162)}...`
        : candidate.description || `Discovered from ${source.name}.`),
    fullSynopsis:
      existing?.fullSynopsis ??
      (candidate.description || `Metadata, images, and links retrieved automatically from ${source.name}.`),
    languages: existing?.languages ?? 'English',
    subtitles: existing?.subtitles ?? 'EN',
    audio: existing?.audio ?? 'Stereo / 5.1',
    headerBadge:
      existing?.headerBadge ??
      (youtubeVideoId ? 'YOUTUBE TRAILER · CRAWLED' : 'CRAWLED SOURCE · HD'),
    spotlightBadge: existing?.spotlightBadge,
    spotlightBadgeTone: existing?.spotlightBadgeTone,
    stillUrl: stillImage,
    posterUrl: bestImage,
    isSpotlight: existing?.isSpotlight ?? false,
    inCatalogGrid: existing ? existing.inCatalogGrid : true,
    qualityOptions: existing?.qualityOptions ?? [
      {
        id: '4k',
        title: '4K HDR Master',
        shortLabel: '4K HDR',
        subtitle: 'Best for laptops & external displays',
        sizeLabel: '3.2 GB',
        sizeGb: 3.2,
      },
      {
        id: '1080p',
        title: '1080p HD (Recommended)',
        shortLabel: '1080p HD',
        subtitle: 'Balanced clarity & fast download',
        sizeLabel: '1.2 GB',
        sizeGb: 1.2,
      },
      {
        id: '720p',
        title: '720p Travel Saver',
        shortLabel: '720p Travel',
        subtitle: 'Compact file for tight storage',
        sizeLabel: '680 MB',
        sizeGb: 0.68,
      },
    ],
    trailerCaptions: existing?.trailerCaptions ?? [
      `[STREAMING TRAILER FROM ${source.name.toUpperCase()}]`,
      cleanTitle,
    ],
    filmCaptions: existing?.filmCaptions ?? [
      `[SOURCE PLAYBACK · ${cleanTitle.toUpperCase()}]`,
    ],
    youtubeTrailerUrl,
    youtubeVideoId,
    downloadLinks: mergedDownloads,
    sourceName: source.name,
    sourceUrl: candidate.sourcePageUrl,
    isCrawled: existing?.isCrawled ?? true,
    crawledAt: new Date().toISOString(),
  };
}

function dedupeAndSortDownloadLinks(links: DownloadLinkItem[]): DownloadLinkItem[] {
  const unique = links.filter(
    (link, idx, arr) => arr.findIndex((x) => x.url === link.url) === idx
  );
  unique.sort((a, b) => {
    const aDirect = /\.(mp4|mkv|webm|ogv)(\?|$)/i.test(a.url) ? 0 : 1;
    const bDirect = /\.(mp4|mkv|webm|ogv)(\?|$)/i.test(b.url) ? 0 : 1;
    return aDirect - bDirect;
  });
  return unique;
}

function mergeCandidates(candidates: ExtractedMovieCandidate[]): ExtractedMovieCandidate[] {
  const byUrl = new Map<string, ExtractedMovieCandidate>();
  for (const c of candidates) {
    const clean = cleanMovieTitle(c.title);
    if (!clean || clean.length < 2) continue;
    const urlKey = c.sourcePageUrl;
    const prev = byUrl.get(urlKey);
    if (!prev) {
      byUrl.set(urlKey, {
        ...c,
        title: clean,
        downloadLinks: dedupeAndSortDownloadLinks(c.downloadLinks),
      });
    } else {
      byUrl.set(urlKey, {
        ...prev,
        title: prev.title.length <= clean.length ? prev.title : clean,
        description:
          c.description.length > prev.description.length ? c.description : prev.description,
        imageUrl: c.imageUrl ?? prev.imageUrl,
        youtubeTrailerUrl: c.youtubeTrailerUrl ?? prev.youtubeTrailerUrl,
        youtubeVideoId: c.youtubeVideoId ?? prev.youtubeVideoId,
        downloadLinks: dedupeAndSortDownloadLinks([...c.downloadLinks, ...prev.downloadLinks]),
        director: c.director ?? prev.director,
        year: c.year ?? prev.year,
      });
    }
  }

  const byKey = new Map<string, ExtractedMovieCandidate>();
  for (const c of byUrl.values()) {
    const key = cleanMovieTitle(c.title).toLowerCase();
    if (!key || key.length < 2) continue;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, c);
    } else {
      byKey.set(key, {
        ...prev,
        description:
          c.description.length > prev.description.length ? c.description : prev.description,
        imageUrl: c.imageUrl ?? prev.imageUrl,
        youtubeTrailerUrl: c.youtubeTrailerUrl ?? prev.youtubeTrailerUrl,
        youtubeVideoId: c.youtubeVideoId ?? prev.youtubeVideoId,
        downloadLinks: dedupeAndSortDownloadLinks([...prev.downloadLinks, ...c.downloadLinks]),
        director: c.director ?? prev.director,
        year: c.year ?? prev.year,
      });
    }
  }

  return Array.from(byKey.values());
}

async function crawlSingleSource(
  source: CrawlSource,
  onProgressFlush?: (candidates: ExtractedMovieCandidate[]) => void
): Promise<{
  candidates: ExtractedMovieCandidate[];
  error?: string;
}> {
  const candidates: ExtractedMovieCandidate[] = [];
  const isCustom = source.kind === 'custom';
  const maxRequestsPerCrawl = isCustom ? 240 : 28;
  const maxDepth = isCustom ? 5 : 2;
  const maxRssItems = isCustom ? 30 : 10;
  const maxPaginationLinks = isCustom ? 25 : 2;
  const maxCategoryLinks = isCustom ? 12 : 0;

  let paginationQueued = 0;
  let categoryQueued = 0;
  let lastFlushedCount = 0;

  try {
    const validatedRoot = await validatePublicHttpUrl(source.url);
    const rootOrigin = validatedRoot.origin;
    const rootHost = validatedRoot.hostname.toLowerCase();

    const enqueuedUrls = new Set<string>([validatedRoot.toString()]);
    const config = new Configuration({ persistStorage: false });
    let crawlerInstance: CheerioCrawler | null = null;

    const queueRequests = async (
      items: Array<{
        url: string;
        depth: number;
        role: 'listing' | 'detail' | 'mirror';
        parentUrl?: string;
        parentTitle?: string;
      }>
    ) => {
      if (!crawlerInstance || items.length === 0) return;
      const fresh = items.filter((item) => {
        if (enqueuedUrls.has(item.url)) return false;
        enqueuedUrls.add(item.url);
        return true;
      });
      if (fresh.length === 0) return;
      await crawlerInstance.addRequests(
        fresh.map((item) => ({
          url: item.url,
          userData: {
            depth: item.depth,
            role: item.role,
            parentUrl: item.parentUrl,
            parentTitle: item.parentTitle,
          },
        }))
      );
    };

    const crawler = new CheerioCrawler({
      configuration: config,
      maxRequestsPerCrawl,
      maxConcurrency: isCustom ? 4 : 2,
      requestHandlerTimeoutSecs: 20,
      maxRequestRetries: 1,
      additionalMimeTypes: ['application/xhtml+xml', 'application/rss+xml', 'application/xml', 'text/xml'],
      preNavigationHooks: [
        async ({ request }) => {
          await validatePublicHttpUrl(request.url);
        },
      ],
      async requestHandler({ request, $ }) {
        const pageUrl = request.loadedUrl ?? request.url;
        const depth = Number(request.userData?.depth ?? 0);
        const role = (request.userData?.role as 'listing' | 'detail' | 'mirror' | undefined) ?? 'listing';
        const parentUrl = typeof request.userData?.parentUrl === 'string' ? request.userData.parentUrl : undefined;
        const parentTitle = typeof request.userData?.parentTitle === 'string' ? request.userData.parentTitle : undefined;

        const nextRequests: Array<{
          url: string;
          depth: number;
          role: 'listing' | 'detail' | 'mirror';
          parentUrl?: string;
          parentTitle?: string;
        }> = [];

        // 0. Support RSS / XML feeds (including Archive.org collection-rss.php)
        const rssItems = $('item');
        if (rssItems.length > 0) {
          rssItems.slice(0, maxRssItems).each((_, el) => {
            const itemTitle = cleanMovieTitle($(el).find('title').first().text());
            const itemLink = sanitizeHttpUrl($(el).find('link').first().text(), pageUrl);
            const itemDesc = $(el)
              .find('description')
              .first()
              .text()
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .trim();
            const itemThumb = sanitizeHttpUrl(
              $(el).find('media\\:thumbnail, thumbnail, enclosure[type^="image"]').first().attr('url'),
              pageUrl
            );
            const enclosureVideo = sanitizeHttpUrl(
              $(el).find('enclosure[type^="video"]').first().attr('url'),
              pageUrl
            );

            if (itemLink && depth < maxDepth) {
              nextRequests.push({ url: itemLink, depth: depth + 1, role: 'detail' });
            }

            if (itemTitle && itemLink) {
              candidates.push({
                title: itemTitle,
                description: itemDesc || `Discovered via ${source.name}`,
                imageUrl: itemThumb,
                downloadLinks: enclosureVideo
                  ? [{ label: 'Direct Video Download', url: enclosureVideo, format: 'MP4' }]
                  : [],
                sourcePageUrl: itemLink,
              });
            }
          });

          const nextFeedLink = sanitizeHttpUrl(
            $('link[rel="next"], atom\\:link[rel="next"]').first().attr('href'),
            pageUrl
          );
          if (nextFeedLink && depth < maxDepth && paginationQueued < maxPaginationLinks) {
            paginationQueued += 1;
            nextRequests.push({ url: nextFeedLink, depth: depth + 1, role: 'listing' });
          }

          await queueRequests(nextRequests);
          if (onProgressFlush && candidates.length - lastFlushedCount >= 5) {
            lastFlushedCount = candidates.length;
            onProgressFlush(candidates);
          }
          return;
        }

        // 1. If Archive.org collection HTML page is client-side rendered, pivot to its RSS feed
        if (
          rootHost.endsWith('archive.org') &&
          pageUrl.includes('/details/') &&
          $('meta[property="og:video"]').length === 0 &&
          $('a[href$=".mp4"]').length === 0 &&
          depth === 0
        ) {
          const collectionId = validatedRoot.pathname.split('/details/')[1]?.split('/')[0];
          if (collectionId) {
            const rssUrl = `https://archive.org/services/collection-rss.php?collection=${encodeURIComponent(collectionId)}`;
            await queueRequests([{ url: rssUrl, depth: 0, role: 'listing' }]);
            return;
          }
        }

        // 2. Parse JSON-LD structured movie/video data
        $('script[type="application/ld+json"]').each((_, el) => {
          const rawJson = $(el).text().trim();
          if (!rawJson) return;
          try {
            const parsed = JSON.parse(rawJson);
            const items = Array.isArray(parsed)
              ? parsed
              : Array.isArray(parsed?.itemListElement)
              ? parsed.itemListElement.map((x: Record<string, unknown>) => x.item ?? x)
              : [parsed];

            for (const item of items) {
              if (!item || typeof item !== 'object') continue;
              const typeVal = String(item['@type'] ?? '').toLowerCase();
              if (!/(movie|videoobject|creativework|film)/.test(typeVal)) continue;

              const title = typeof item.name === 'string' ? cleanMovieTitle(item.name) : '';
              if (!title || title.length < 2 || isGenericSiteTitle(title, rootHost)) continue;

              const desc = typeof item.description === 'string' ? item.description.trim() : '';
              const rawImg =
                typeof item.image === 'string'
                  ? item.image
                  : typeof item.thumbnailUrl === 'string'
                  ? item.thumbnailUrl
                  : Array.isArray(item.image) && typeof item.image[0] === 'string'
                  ? item.image[0]
                  : undefined;
              const imageUrl = sanitizeHttpUrl(rawImg, pageUrl);

              const trailerRaw =
                typeof item.trailer?.embedUrl === 'string'
                  ? item.trailer.embedUrl
                  : typeof item.trailer?.url === 'string'
                  ? item.trailer.url
                  : typeof item.embedUrl === 'string'
                  ? item.embedUrl
                  : undefined;
              const ytUrl = sanitizeHttpUrl(trailerRaw, pageUrl);
              const ytId = ytUrl ? extractYouTubeVideoId(ytUrl) : null;

              const dlLinks: DownloadLinkItem[] = [];
              const contentUrl = sanitizeHttpUrl(
                typeof item.contentUrl === 'string' ? item.contentUrl : undefined,
                pageUrl
              );
              if (contentUrl) {
                dlLinks.push({
                  label: 'Direct Source Stream',
                  url: contentUrl,
                  format: contentUrl.toLowerCase().includes('.mp4') ? 'MP4' : 'Video',
                });
              }

              const directorName =
                typeof item.director?.name === 'string'
                  ? item.director.name
                  : Array.isArray(item.director) && typeof item.director[0]?.name === 'string'
                  ? item.director[0].name
                  : undefined;

              const yearMatch = String(item.datePublished ?? item.copyrightYear ?? '').match(
                /(19|20)\d{2}/
              );

              candidates.push({
                title,
                description: desc,
                imageUrl,
                youtubeTrailerUrl: ytId ? `https://www.youtube.com/watch?v=${ytId}` : undefined,
                youtubeVideoId: ytId ?? undefined,
                downloadLinks: dlLinks,
                director: directorName,
                year: yearMatch ? Number(yearMatch[0]) : undefined,
                sourcePageUrl: parentUrl ?? pageUrl,
              });
            }
          } catch {
            // Ignore malformed JSON-LD blocks
          }
        });

        // 3. Scan page for YouTube trailer links & direct video/movie download links
        let foundYoutubeId: string | null = null;
        $('a[href], iframe[src], iframe[data-src], link[href], [data-youtube-id]').each((_, el) => {
          if (foundYoutubeId) return;
          const ytAttr = $(el).attr('data-youtube-id');
          if (ytAttr && /^[a-zA-Z0-9_-]{11}$/.test(ytAttr)) {
            foundYoutubeId = ytAttr;
            return;
          }
          const raw = $(el).attr('href') || $(el).attr('src') || $(el).attr('data-src');
          if (!raw) return;
          const safe = sanitizeHttpUrl(raw, pageUrl);
          if (!safe) return;
          const id = extractYouTubeVideoId(safe);
          if (id) foundYoutubeId = id;
        });

        if (!foundYoutubeId) {
          const htmlText = $.html();
          const ytMatch = htmlText.match(
            /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
          );
          if (ytMatch?.[1]) {
            foundYoutubeId = ytMatch[1];
          }
        }

        const downloadLinks: DownloadLinkItem[] = [];
        const seenDl = new Set<string>();

        const ogVideo = sanitizeHttpUrl($('meta[property="og:video"]').attr('content'), pageUrl);
        if (ogVideo && /\.(mp4|webm|mkv|m4v|ogv)/i.test(ogVideo)) {
          seenDl.add(ogVideo);
          downloadLinks.push({
            label: 'Direct MP4 Download',
            url: ogVideo,
            format: 'MP4',
          });
        }

        $('video[src], video source[src], source[src]').each((_, el) => {
          if (downloadLinks.length >= 6) return;
          const safeSrc = sanitizeHttpUrl($(el).attr('src'), pageUrl);
          if (!safeSrc || seenDl.has(safeSrc)) return;
          if (/\.(mp4|webm|mkv|m4v|ogv)(\?|$)/i.test(safeSrc)) {
            seenDl.add(safeSrc);
            const extMatch = safeSrc.toLowerCase().match(/\.(mp4|webm|mkv|m4v|ogv)/i);
            downloadLinks.push({
              label: 'Embedded Video File',
              url: safeSrc,
              format: extMatch ? extMatch[1].toUpperCase() : 'MP4',
            });
          }
        });

        $('a[href]').each((_, el) => {
          if (downloadLinks.length >= 6) return;
          const rawHref = $(el).attr('href');
          const safeHref = sanitizeHttpUrl(rawHref, pageUrl);
          if (!safeHref || seenDl.has(safeHref)) return;

          const lower = safeHref.toLowerCase();
          if (isBlockedUtilityUrl(lower)) return;

          const linkText = $(el).text().replace(/\s+/g, ' ').trim();
          const isVideoFile = /\.(mp4|webm|mkv|m4v|ogv)(\.html?)?(\?|$)/i.test(lower);
          const isPhpVideo = /movie\.php\?.*type=\.(mp4|mkv|webm)/i.test(lower);
          const isArchiveMedia =
            lower.includes('archive.org/download/') && /\.(mp4|ogv|mkv|webm)(\?|$)/i.test(lower);
          const isKnownDownloadHost =
            /(downloadwella\.com|pixeldrain\.com|gofile\.io|mediafire\.com|mega\.nz|drive\.google\.com\/file|1fichier\.com|krakenfiles\.com|sabishare\.com)/i.test(
              lower
            );
          const hasDownloadAttr = $(el).attr('download') !== undefined;
          const isMainDownloadButton =
            $(el).closest('main, article, .entry-content, .post-content, .download-box, .links').length > 0 &&
            /^(download(\s+(movie|film|video|mp4|mkv|hd|720p|1080p|4k|now|here|server\s*\d*))?|get\s+download\s+link|mirror\s*\d*)$/i.test(
              linkText
            );

          if (
            isVideoFile ||
            isPhpVideo ||
            isArchiveMedia ||
            isKnownDownloadHost ||
            hasDownloadAttr ||
            isMainDownloadButton
          ) {
            seenDl.add(safeHref);
            const extMatch = lower.match(/\.(mp4|webm|mkv|m4v|ogv)/i);
            downloadLinks.push({
              label: linkText.slice(0, 48) || 'Download Movie File',
              url: safeHref,
              format: extMatch ? extMatch[1].toUpperCase() : 'FILE',
            });
          }
        });

        // 4. Extract movie details on detail pages, mirror pages, or single-movie root pages
        const docTitle = cleanMovieTitle($('title').text() || '');
        const ogTitleRaw = cleanMovieTitle($('meta[property="og:title"]').attr('content') || '');
        const h1Title = cleanMovieTitle($('h1').first().text() || '');

        let resolvedTitle = parentTitle || '';
        if (!resolvedTitle) {
          for (const candidateTitle of [ogTitleRaw, h1Title, docTitle]) {
            if (
              candidateTitle &&
              candidateTitle.length >= 2 &&
              !isGenericSiteTitle(candidateTitle, rootHost)
            ) {
              resolvedTitle = candidateTitle;
              break;
            }
          }
        }

        const ogImage = sanitizeHttpUrl(
          $('meta[property="og:image"]').attr('content') ||
            $('meta[name="twitter:image"]').attr('content'),
          pageUrl
        );

        let fallbackImg = ogImage && !isLikelyDecorativeImage(ogImage) ? ogImage : undefined;
        if (!fallbackImg) {
          $('main img, article img, .entry-content img, img').each((_, el) => {
            if (fallbackImg) return;
            const src = sanitizeHttpUrl(
              $(el).attr('src') || $(el).attr('data-src') || $(el).attr('data-lazy-src'),
              pageUrl
            );
            if (src && !isLikelyDecorativeImage(src)) {
              fallbackImg = src;
            }
          });
        }

        const description = (
          $('meta[property="og:description"]').attr('content') ||
          $('meta[name="description"]').attr('content') ||
          $('.entry-content p, article p, main p').first().text() ||
          ''
        )
          .replace(/\s+/g, ' ')
          .trim();

        const multiCardCount = $('article, .post, .movie-card, .film-card').length;
        const isSingleFilmPage =
          role === 'detail' ||
          role === 'mirror' ||
          (multiCardCount <= 1 && (Boolean(foundYoutubeId) || downloadLinks.length > 0));

        if (isSingleFilmPage && resolvedTitle) {
          const targetSourceUrl = role === 'mirror' && parentUrl ? parentUrl : pageUrl;
          const yearMatch = (resolvedTitle + ' ' + description).match(/\b(19\d{2}|20[0-2]\d)\b/);
          candidates.push({
            title: resolvedTitle,
            description,
            imageUrl: fallbackImg,
            youtubeTrailerUrl: foundYoutubeId
              ? `https://www.youtube.com/watch?v=${foundYoutubeId}`
              : undefined,
            youtubeVideoId: foundYoutubeId ?? undefined,
            downloadLinks,
            year: yearMatch ? Number(yearMatch[0]) : undefined,
            sourcePageUrl: targetSourceUrl,
          });
        }

        // 4b. If a detail page has no direct download link yet, follow same-origin secondary download/mirror links one hop deeper
        if (role === 'detail' && downloadLinks.length === 0 && depth < maxDepth) {
          $('a[href]').each((_, el) => {
            const href = sanitizeHttpUrl($(el).attr('href'), pageUrl);
            if (!href || href === pageUrl || isBlockedUtilityUrl(href)) return;
            try {
              const parsed = new URL(href);
              if (parsed.origin !== rootOrigin) return;
              const textLower = $(el).text().replace(/\s+/g, ' ').trim().toLowerCase();
              const pathLower = parsed.pathname.toLowerCase();
              if (
                /(download|mirror|server|get-link|watch-full)/.test(textLower) ||
                /\/(download|mirror|get-link)\b/.test(pathLower)
              ) {
                nextRequests.push({
                  url: href,
                  depth: depth + 1,
                  role: 'mirror',
                  parentUrl: pageUrl,
                  parentTitle: resolvedTitle || undefined,
                });
              }
            } catch {
              // Ignore invalid URL
            }
          });
        }

        // 5. On ANY listing/catalog/category/paginated page (up to maxDepth), extract cards AND follow deep pagination + category links
        if (depth < maxDepth && role === 'listing') {
          // 5a. WordPress / Blog / Movie Card containers
          $('article, .post, .movie-card, .film-card, .entry, .video-card').each((_, card) => {
            const anchor = $(card)
              .find('h1 a[href], h2 a[href], h3 a[href], .entry-title a[href], a[href]')
              .first();
            const href = sanitizeHttpUrl(anchor.attr('href'), pageUrl);
            if (!href || href === pageUrl || isBlockedUtilityUrl(href) || isPaginationUrl(href)) {
              return;
            }

            try {
              const parsed = new URL(href);
              if (parsed.origin !== rootOrigin) return;
            } catch {
              return;
            }

            const cardTitle = cleanMovieTitle(
              $(card).find('h1, h2, h3, .entry-title, .title').first().text() ||
                anchor.attr('title') ||
                anchor.text()
            );
            const cardImg = sanitizeHttpUrl(
              $(card).find('img').first().attr('src') ||
                $(card).find('img').first().attr('data-src') ||
                $(card).find('img').first().attr('data-lazy-src'),
              pageUrl
            );

            if (!cardTitle || cardTitle.length < 3 || isGenericSiteTitle(cardTitle, rootHost)) return;
            if (cardImg && isLikelyDecorativeImage(cardImg)) return;

            nextRequests.push({ url: href, depth: depth + 1, role: 'detail' });

            const yearMatch = cardTitle.match(/\b(19\d{2}|20[0-2]\d)\b/);
            candidates.push({
              title: cardTitle,
              description: `Discovered on ${source.name}.`,
              imageUrl: cardImg,
              downloadLinks: [],
              year: yearMatch ? Number(yearMatch[0]) : undefined,
              sourcePageUrl: href,
            });
          });

          // 5b. Generic film detail link patterns (/movie/..., /film/..., /details/...)
          $('a[href]').each((_, el) => {
            const href = sanitizeHttpUrl($(el).attr('href'), pageUrl);
            if (!href || href === pageUrl || isBlockedUtilityUrl(href)) return;

            try {
              const parsed = new URL(href);
              if (parsed.origin !== rootOrigin) return;
              const pathLower = parsed.pathname.toLowerCase();

              const looksLikeFilmDetail =
                (pathLower.includes('/details/') &&
                  !pathLower.endsWith('/feature_films') &&
                  !pathLower.endsWith('/scifi_horror')) ||
                /\/(film|films|movie|movies|watch|trailer|video)\/[^/]+/.test(pathLower);

              if (looksLikeFilmDetail && !isCategoryOrMenuUrl(href) && !isPaginationUrl(href)) {
                nextRequests.push({ url: href, depth: depth + 1, role: 'detail' });

                const cardTitle = cleanMovieTitle(
                  $(el).attr('title') ||
                    $(el).find('h2, h3, h4, .ttl, .title').first().text() ||
                    $(el).text()
                );
                const cardImg = sanitizeHttpUrl(
                  $(el).find('img').first().attr('src') ||
                    $(el).closest('article, .item-ia, .card').find('img').first().attr('src'),
                  pageUrl
                );
                if (
                  cardTitle &&
                  cardTitle.length >= 3 &&
                  cardTitle.length <= 90 &&
                  !isGenericSiteTitle(cardTitle, rootHost) &&
                  cardImg &&
                  !isLikelyDecorativeImage(cardImg)
                ) {
                  candidates.push({
                    title: cardTitle,
                    description: `Film catalog entry discovered on ${source.name}.`,
                    imageUrl: cardImg,
                    downloadLinks: [],
                    sourcePageUrl: href,
                  });
                }
              }
            } catch {
              // Ignore invalid URL
            }
          });

          // 5c. Follow Pagination Links (/page/2/, ?page=2, rel="next", .page-numbers, "Next", etc.)
          $(
            'a[rel="next"], .pagination a[href], .nav-links a[href], .page-numbers[href], a[href]'
          ).each((_, el) => {
            if (paginationQueued >= maxPaginationLinks) return;
            const href = sanitizeHttpUrl($(el).attr('href'), pageUrl);
            if (!href || href === pageUrl || isBlockedUtilityUrl(href)) return;

            try {
              const parsed = new URL(href);
              if (parsed.origin !== rootOrigin) return;
            } catch {
              return;
            }

            const textLower = $(el).text().replace(/\s+/g, ' ').trim().toLowerCase();
            const isExplicitNext =
              $(el).attr('rel') === 'next' ||
              $(el).hasClass('next') ||
              $(el).hasClass('page-numbers') ||
              /^(next|next page|older|older posts|»|›|load more|\d+)$/i.test(textLower);

            if (isPaginationUrl(href) || (isExplicitNext && /page|paged|p=/.test(href.toLowerCase()))) {
              if (!enqueuedUrls.has(href)) {
                paginationQueued += 1;
                nextRequests.push({ url: href, depth: depth + 1, role: 'listing' });
              }
            }
          });

          // 5d. Follow Category / Sub-Menu Catalog Pages on custom sources
          if (isCustom && categoryQueued < maxCategoryLinks) {
            $('a[href]').each((_, el) => {
              if (categoryQueued >= maxCategoryLinks) return;
              const href = sanitizeHttpUrl($(el).attr('href'), pageUrl);
              if (!href || href === pageUrl || isBlockedUtilityUrl(href) || isPaginationUrl(href)) {
                return;
              }
              try {
                const parsed = new URL(href);
                if (parsed.origin !== rootOrigin) return;
              } catch {
                return;
              }
              if (isCategoryOrMenuUrl(href) && !enqueuedUrls.has(href)) {
                categoryQueued += 1;
                nextRequests.push({ url: href, depth: depth + 1, role: 'listing' });
              }
            });
          }
        }

        await queueRequests(nextRequests);

        if (onProgressFlush && candidates.length - lastFlushedCount >= 5) {
          lastFlushedCount = candidates.length;
          onProgressFlush(candidates);
        }
      },
    });
    crawlerInstance = crawler;

    await crawler.run([{ url: validatedRoot.toString(), userData: { depth: 0, role: 'listing' } }]);
    return { candidates };
  } catch (err) {
    return {
      candidates,
      error: err instanceof Error ? err.message : 'Crawl failed for this source.',
    };
  }
}

let activeCrawlPromise: Promise<{
  addedCount: number;
  updatedCount: number;
  errors: string[];
}> | null = null;

export function isCrawlRunning(): boolean {
  return activeCrawlPromise !== null;
}

export async function runCrawleeSync(targetSourceId?: string): Promise<{
  addedCount: number;
  updatedCount: number;
  errors: string[];
}> {
  if (activeCrawlPromise) {
    return activeCrawlPromise;
  }

  activeCrawlPromise = (async () => {
    const db = readDatabase();
    db.crawlStatus.isRunning = true;
    writeDatabase(db);

    const errors: string[] = [];
    const addedKeys = new Set<string>();
    const updatedKeys = new Set<string>();

    const persistSourceCandidates = (
      source: CrawlSource,
      rawCandidates: ExtractedMovieCandidate[],
      finalizeStatus?: { error?: string }
    ): number => {
      const currentDb = readDatabase();
      const merged = mergeCandidates(rawCandidates);
      const maxPerSource = source.kind === 'custom' ? 150 : 18;
      let sourceItems = 0;

      for (const candidate of merged) {
        if (sourceItems >= maxPerSource) break;
        if (
          !candidate.imageUrl &&
          !candidate.youtubeVideoId &&
          candidate.downloadLinks.length === 0
        ) {
          continue;
        }

        const normalizedTitle = cleanMovieTitle(candidate.title).toLowerCase();
        const existingIndex = currentDb.movies.findIndex(
          (m) =>
            (m.sourceUrl && m.sourceUrl === candidate.sourcePageUrl) ||
            m.title.toLowerCase() === normalizedTitle
        );

        if (existingIndex >= 0) {
          const existing = currentDb.movies[existingIndex];
          currentDb.movies[existingIndex] = buildCrawledMovie(candidate, source, existing);
          if (!addedKeys.has(existing.id)) {
            updatedKeys.add(existing.id);
          }
        } else {
          const newMovie = buildCrawledMovie(candidate, source);
          currentDb.movies.push(newMovie);
          addedKeys.add(newMovie.id);
        }
        sourceItems += 1;
      }

      const sourceIdx = currentDb.sources.findIndex((s) => s.id === source.id);
      if (sourceIdx >= 0) {
        currentDb.sources[sourceIdx] = {
          ...currentDb.sources[sourceIdx],
          lastCrawledAt: new Date().toISOString(),
          lastStatus: finalizeStatus
            ? finalizeStatus.error && sourceItems === 0
              ? 'error'
              : 'success'
            : currentDb.sources[sourceIdx].lastStatus,
          lastError:
            finalizeStatus && finalizeStatus.error && sourceItems === 0
              ? finalizeStatus.error
              : undefined,
          itemsFound: Math.max(sourceItems, currentDb.sources[sourceIdx].itemsFound ?? 0),
        };
      }

      currentDb.crawlStatus.lastCrawlAddedCount = addedKeys.size;
      currentDb.crawlStatus.lastCrawlUpdatedCount = updatedKeys.size;
      writeDatabase(currentDb);
      return sourceItems;
    };

    try {
      const sourcesToRun = db.sources.filter((s) =>
        targetSourceId ? s.id === targetSourceId : s.enabled
      );

      for (const source of sourcesToRun) {
        const { candidates, error } = await crawlSingleSource(source, (partial) => {
          persistSourceCandidates(source, partial);
        });
        const sourceItems = persistSourceCandidates(source, candidates, { error });

        if (error && sourceItems === 0) {
          errors.push(`${source.name}: ${error}`);
        }
      }

      const latest = readDatabase();
      const now = new Date();
      latest.crawlStatus = {
        ...latest.crawlStatus,
        isRunning: false,
        lastCrawlAt: now.toISOString(),
        nextCrawlAt: new Date(
          now.getTime() + latest.crawlStatus.intervalHours * 60 * 60 * 1000
        ).toISOString(),
        lastCrawlAddedCount: addedKeys.size,
        lastCrawlUpdatedCount: updatedKeys.size,
      };
      writeDatabase(latest);
    } finally {
      const latest = readDatabase();
      if (latest.crawlStatus.isRunning) {
        latest.crawlStatus.isRunning = false;
        writeDatabase(latest);
      }
      activeCrawlPromise = null;
    }

    return {
      addedCount: addedKeys.size,
      updatedCount: updatedKeys.size,
      errors,
    };
  })();

  return activeCrawlPromise;
}

let schedulerStarted = false;

export function startDailyCrawlScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const checkAndRunDailySync = async () => {
    const db = readDatabase();
    if (!db.crawlStatus.autoUpdateEnabled || db.crawlStatus.isRunning) return;

    const intervalMs = db.crawlStatus.intervalHours * 60 * 60 * 1000;
    const lastMs = db.crawlStatus.lastCrawlAt ? Date.parse(db.crawlStatus.lastCrawlAt) : 0;

    if (!lastMs || Date.now() - lastMs >= intervalMs) {
      await runCrawleeSync();
    }
  };

  setTimeout(() => {
    void checkAndRunDailySync();
  }, 12000);

  setInterval(() => {
    void checkAndRunDailySync();
  }, 60 * 60 * 1000);
}
