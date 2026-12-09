import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

/**
 * Vite dev/preview middleware that persists Monkeychord training progress,
 * telemetry logs, custom MusicXML pieces, and preferences to
 * `progress/monkeychord-progress.json` inside the repository.
 */
export function createProgressSyncPlugin() {
  const progressDir = path.join(ROOT_DIR, 'progress');
  const progressFile = path.join(progressDir, 'monkeychord-progress.json');
  const legacyDir = path.join(ROOT_DIR, 'my json files');

  const resolveInitialFile = () => {
    if (fs.existsSync(progressFile)) return progressFile;
    if (fs.existsSync(legacyDir)) {
      const files = fs
        .readdirSync(legacyDir)
        .filter((f) => f.endsWith('.json'))
        .sort();
      if (files.length > 0) {
        return path.join(legacyDir, files[files.length - 1]);
      }
    }
    return null;
  };

  const attachMiddleware = (middlewares) => {
    middlewares.use('/api/progress', (req, res) => {
      res.setHeader('Content-Type', 'application/json');

      if (req.method === 'GET') {
        try {
          const sourceFile = resolveInitialFile();
          if (!sourceFile) {
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: false, payload: null }));
            return;
          }
          const raw = fs.readFileSync(sourceFile, 'utf8');
          const parsed = JSON.parse(raw);
          if (sourceFile !== progressFile && parsed?.app === 'monkeychord') {
            fs.mkdirSync(progressDir, { recursive: true });
            fs.writeFileSync(progressFile, JSON.stringify(parsed, null, 2), 'utf8');
          }
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, payload: parsed }));
        } catch (err) {
          res.statusCode = 500;
          res.end(
            JSON.stringify({
              ok: false,
              error: err instanceof Error ? err.message : 'Failed to read progress',
            })
          );
        }
        return;
      }

      if (req.method === 'POST') {
        const chunks = [];
        let totalBytes = 0;
        const MAX_BYTES = 25 * 1024 * 1024;
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes <= MAX_BYTES) {
            chunks.push(chunk);
          }
        });
        req.on('end', () => {
          if (totalBytes > MAX_BYTES) {
            res.statusCode = 413;
            res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
            return;
          }
          try {
            const rawBody = chunks.join('');
            const parsed = JSON.parse(rawBody);
            if (
              !parsed ||
              parsed.app !== 'monkeychord' ||
              !Array.isArray(parsed.runs) ||
              !Array.isArray(parsed.waitLogs)
            ) {
              res.statusCode = 400;
              res.end(
                JSON.stringify({
                  ok: false,
                  error: 'Invalid monkeychord backup payload',
                })
              );
              return;
            }
            fs.mkdirSync(progressDir, { recursive: true });
            const tmpFile = `${progressFile}.tmp`;
            fs.writeFileSync(tmpFile, JSON.stringify(parsed, null, 2), 'utf8');
            fs.renameSync(tmpFile, progressFile);
            res.statusCode = 200;
            res.end(
              JSON.stringify({
                ok: true,
                runs: parsed.runs.length,
                savedAt: new Date().toISOString(),
              })
            );
          } catch (err) {
            res.statusCode = 400;
            res.end(
              JSON.stringify({
                ok: false,
                error: err instanceof Error ? err.message : 'Invalid JSON',
              })
            );
          }
        });
        return;
      }

      res.statusCode = 405;
      res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    });
  };

  return {
    name: 'monkeychord-progress-sync',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}
