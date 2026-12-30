import Module from 'module';

import applyInterop from './apply-interop.ts';
import moduleType from './module-type.ts';
import supportsSyncRequireESM from './supports-sync-require-esm.ts';
import type { LoadOptions } from './types.ts';

// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const _require = typeof require !== 'undefined' && require !== global.require ? require : Module.createRequire(import.meta.url);

/**
 * Sync version - only works for CJS or ESM on Node 23+.
 * Throws if ESM on Node < 23.
 */
export default function loadModuleSync(filePath: string, options?: LoadOptions): unknown {
  const opts = options || {};
  const type = opts.moduleType === 'auto' || !opts.moduleType ? moduleType(filePath) : opts.moduleType;

  if (type === 'commonjs') {
    const mod = _require(filePath);
    return applyInterop(mod, opts);
  }

  // ESM
  if (!supportsSyncRequireESM()) {
    throw new Error(`Sync loading of ESM requires Node 23+. Current: ${process.version}. Use loadModule() (async) instead.`);
  }

  const mod = _require(filePath);
  return applyInterop(mod, opts);
}
