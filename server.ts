import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  claimFirstAdminPasscode,
  createAdminSession,
  extractBearerToken,
  getAdminAuthStatus,
  isValidAdminToken,
  requireAdmin,
  revokeAdminToken,
  verifyPasscode,
} from './server/auth.ts';
import { runCrawleeSync, startDailyCrawlScheduler } from './server/crawler.ts';
import { readDatabase, writeDatabase } from './server/db.ts';
import { validatePublicHttpUrl } from './server/urlSafety.ts';
import type { CrawlSource, MovieReview } from './src/types/arena.ts';

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // Bootstrap public catalog, reviews, and non-sensitive crawl summary
  app.get('/api/bootstrap', (_req, res) => {
    const db = readDatabase();
    res.json({
      movies: db.movies,
      reviews: db.reviews,
      sources: db.sources,
      crawlStatus: db.crawlStatus,
    });
  });

  // Admin authentication status & login/setup
  app.get('/api/admin/status', (req, res) => {
    const status = getAdminAuthStatus();
    const token = extractBearerToken(req);
    res.json({
      ...status,
      authenticated: isValidAdminToken(token),
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const result = claimFirstAdminPasscode(passcode);
    if (!result.ok) {
      res.status(400).json({ error: result.error ?? 'Setup failed.' });
      return;
    }
    const token = createAdminSession();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!verifyPasscode(passcode)) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
    const token = createAdminSession();
    res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    revokeAdminToken(extractBearerToken(req));
    res.json({ ok: true });
  });

  // Submit a new rating & review for a film
  app.post('/api/movies/:id/reviews', (req, res) => {
    const movieId = String(req.params.id || '').trim();
    const db = readDatabase();
    const movieExists = db.movies.some((m) => m.id === movieId);
    if (!movieExists) {
      res.status(404).json({ error: 'Film not found.' });
      return;
    }

    const rawRating = Number(req.body?.rating);
    const rating = Number.isInteger(rawRating) ? rawRating : Math.round(rawRating);
    if (Number.isNaN(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }

    const author =
      typeof req.body?.author === 'string' && req.body.author.trim().length > 0
        ? req.body.author.trim().slice(0, 60)
        : 'Traveler';

    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
    if (comment.length < 3 || comment.length > 1000) {
      res.status(400).json({ error: 'Review must be between 3 and 1,000 characters.' });
      return;
    }

    const newReview: MovieReview = {
      id: `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      movieId,
      author,
      rating,
      comment,
      createdAt: new Date().toISOString(),
    };

    db.reviews = [newReview, ...db.reviews];
    writeDatabase(db);

    res.status(201).json({
      review: newReview,
      reviews: db.reviews.filter((r) => r.movieId === movieId),
    });
  });

  // Delete a review
  app.delete('/api/movies/:movieId/reviews/:reviewId', (req, res) => {
    const movieId = String(req.params.movieId || '').trim();
    const reviewId = String(req.params.reviewId || '').trim();
    const db = readDatabase();

    db.reviews = db.reviews.filter((r) => !(r.movieId === movieId && r.id === reviewId));
    writeDatabase(db);

    res.json({
      reviews: db.reviews.filter((r) => r.movieId === movieId),
    });
  });

  // Protected /admin routes: Add custom movie/video crawl source URL (with SSRF validation)
  app.post('/api/sources', requireAdmin, async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const mediaType = req.body?.mediaType === 'videos' ? 'videos' : 'movies';
    const crawlNow = Boolean(req.body?.crawlNow);

    let validated: URL;
    try {
      validated = await validatePublicHttpUrl(rawUrl);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid source URL.',
      });
      return;
    }

    const db = readDatabase();
    const normalizedUrl = validated.toString();
    const duplicate = db.sources.find((s) => s.url.toLowerCase() === normalizedUrl.toLowerCase());
    if (duplicate) {
      res.status(409).json({ error: 'This source URL is already configured.' });
      return;
    }

    const fallbackName = validated.hostname.replace(/^www\./, '');
    const newSource: CrawlSource = {
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: (rawName || fallbackName).slice(0, 80),
      url: normalizedUrl,
      kind: 'custom',
      mediaType,
      enabled: true,
      lastStatus: 'idle',
      itemsFound: 0,
    };

    db.sources.push(newSource);
    writeDatabase(db);

    if (crawlNow) {
      const syncPromise = runCrawleeSync(newSource.id);
      const raceResult = await Promise.race([
        syncPromise.then((res) => ({ finished: true as const, res })),
        new Promise<{ finished: false }>((resolve) =>
          setTimeout(() => resolve({ finished: false }), 2500)
        ),
      ]);
      const updatedDb = readDatabase();
      res.status(201).json({
        source: updatedDb.sources.find((s) => s.id === newSource.id) ?? newSource,
        movies: updatedDb.movies,
        sources: updatedDb.sources,
        crawlStatus: updatedDb.crawlStatus,
        result: raceResult.finished ? raceResult.res : undefined,
        inProgress: !raceResult.finished,
      });
      return;
    }

    res.status(201).json({
      source: newSource,
      sources: db.sources,
    });
  });

  // Protected /admin route: Enable or disable a crawl source
  app.patch('/api/sources/:id', requireAdmin, (req, res) => {
    const sourceId = String(req.params.id || '').trim();
    const enabled = Boolean(req.body?.enabled);

    const db = readDatabase();
    const idx = db.sources.findIndex((s) => s.id === sourceId);
    if (idx < 0) {
      res.status(404).json({ error: 'Source not found.' });
      return;
    }

    db.sources[idx] = { ...db.sources[idx], enabled };
    writeDatabase(db);
    res.json({ sources: db.sources });
  });

  // Protected /admin route: Remove a custom crawl source
  app.delete('/api/sources/:id', requireAdmin, (req, res) => {
    const sourceId = String(req.params.id || '').trim();
    const db = readDatabase();
    const target = db.sources.find((s) => s.id === sourceId);
    if (!target) {
      res.status(404).json({ error: 'Source not found.' });
      return;
    }
    if (target.kind === 'popular') {
      res.status(400).json({ error: 'Built-in popular sources can be disabled instead of deleted.' });
      return;
    }

    db.sources = db.sources.filter((s) => s.id !== sourceId);
    writeDatabase(db);
    res.json({ sources: db.sources });
  });

  // Protected /admin route: Trigger Crawlee sync across enabled sources or a single source
  app.post('/api/crawl', requireAdmin, async (req, res) => {
    const sourceId =
      typeof req.body?.sourceId === 'string' && req.body.sourceId.trim()
        ? req.body.sourceId.trim()
        : undefined;

    const syncPromise = runCrawleeSync(sourceId);
    const raceResult = await Promise.race([
      syncPromise.then((result) => ({ finished: true as const, result })),
      new Promise<{ finished: false }>((resolve) =>
        setTimeout(() => resolve({ finished: false }), 2500)
      ),
    ]);
    const db = readDatabase();
    res.status(raceResult.finished ? 200 : 202).json({
      result: raceResult.finished ? raceResult.result : undefined,
      inProgress: !raceResult.finished,
      movies: db.movies,
      sources: db.sources,
      crawlStatus: db.crawlStatus,
    });
  });

  // Protected /admin route: Toggle daily automatic database updates
  app.patch('/api/crawl/settings', requireAdmin, (req, res) => {
    const autoUpdateEnabled = Boolean(req.body?.autoUpdateEnabled);
    const db = readDatabase();
    db.crawlStatus = {
      ...db.crawlStatus,
      autoUpdateEnabled,
      nextCrawlAt: autoUpdateEnabled
        ? new Date(Date.now() + db.crawlStatus.intervalHours * 60 * 60 * 1000).toISOString()
        : null,
    };
    writeDatabase(db);
    res.json({ crawlStatus: db.crawlStatus });
  });

  // Serve Vite in dev or built dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Movie Arena server listening on http://localhost:${PORT}`);
    startDailyCrawlScheduler();
  });
}

void startServer();
