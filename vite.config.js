import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Serves the root `models/` directory during dev/preview and copies it into
 * `dist/models/` during production build without moving or renaming user assets.
 */
function serveAndCopyModels() {
  const rootModelsDir = path.resolve(__dirname, 'models');
  return {
    name: 'serve-and-copy-models',
    configureServer(server) {
      server.middlewares.use('/models', (req, res, next) => {
        const cleanUrl = (req.url || '/').split('?')[0].replace(/^\/+/, '');
        const target = path.resolve(rootModelsDir, cleanUrl);
        if (!target.startsWith(rootModelsDir) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
          return next();
        }
        if (target.endsWith('.gltf')) {
          res.setHeader('Content-Type', 'model/gltf+json');
        } else if (target.endsWith('.glb')) {
          res.setHeader('Content-Type', 'model/gltf-binary');
        }
        fs.createReadStream(target).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve(__dirname, 'dist');
      const destModels = path.join(outDir, 'models');
      if (!fs.existsSync(rootModelsDir)) return;
      fs.mkdirSync(destModels, { recursive: true });
      for (const entry of fs.readdirSync(rootModelsDir)) {
        const src = path.join(rootModelsDir, entry);
        const dst = path.join(destModels, entry);
        if (fs.statSync(src).isFile()) {
          fs.copyFileSync(src, dst);
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [serveAndCopyModels()],
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
