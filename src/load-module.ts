import Module from 'module';
import url from 'url';

import applyInterop from './apply-interop.ts';
import moduleType from './module-type.ts';
import supportsESM from './supports-esm.ts';
import supportsSyncRequireESM from './supports-sync-require-esm.ts';
import type { LoadCallback, LoadOptions } from './types.ts';

// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const _require = typeof require !== 'undefined' && require !== global.require ? require : Module.createRequire(import.meta.url);

/**
 * Load a module (CJS or ESM) with callback-based API.
 * Works on all Node versions - uses require() or import() as appropriate.
 */
export default function loadModule(filePath: string, callback: LoadCallback): void;
export default function loadModule(filePath: string, options: LoadOptions, callback: LoadCallback): void;
export default function loadModule(filePath: string, optionsOrCallback: LoadOptions | LoadCallback, maybeCallback?: LoadCallback): void {
  let options: LoadOptions;
  let callback: LoadCallback;

  if (typeof optionsOrCallback === 'function') {
    options = {};
    callback = optionsOrCallback;
  } else {
    options = optionsOrCallback;
    callback = maybeCallback as LoadCallback;
  }

  const type = options.moduleType === 'auto' || !options.moduleType ? moduleType(filePath) : options.moduleType;

  if (type === 'commonjs') {
    try {
      const mod = _require(filePath);
      callback(null, applyInterop(mod, options));
    } catch (err) {
      callback(err as Error);
    }
    return;
  }

  // ESM
  if (!supportsESM()) {
    callback(new Error(`ESM requires Node 12+. Current: ${process.version}`));
    return;
  }

  if (supportsSyncRequireESM()) {
    // Node 23+: sync require works on ESM
    try {
      const mod = _require(filePath);
      callback(null, applyInterop(mod, options));
    } catch (err) {
      callback(err as Error);
    }
    return;
  }

  // Node 12-22: use import()
  // ESM build: preserved as import()
  // CJS build: transpiled to require() - will fail on .mjs, but that's expected
  // Convert to file URL for Windows compatibility (import() requires file:// URLs on Windows)
  const fileUrl = url.pathToFileURL(filePath).href;
  import(fileUrl).then((mod) => callback(null, applyInterop(mod, options))).catch((err) => callback(err));
}
