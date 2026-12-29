import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import type { Plugin } from 'vite';
import { frameworkHash } from './src/lib/share.ts';
import { validateV4, type VepfState } from './src/lib/vepf.ts';

const CONFIG = 'vepf-config.json';

const git = (...args: string[]): string =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

/**
 * Finds every earlier set of dimensions in the Git history of vepf-config.json.
 * Share links made with an earlier version still open because these are published too.
 */
function earlierFrameworks(): Map<string, string> {
  const found = new Map<string, string>();
  const current = frameworkHash(validateV4(JSON.parse(fs.readFileSync(CONFIG, 'utf8'))));
  let commits: string[];
  try {
    commits = git('log', '--format=%H', '--', CONFIG).split('\n').filter(Boolean);
  } catch {
    return found; // Not a Git repository, for example a downloaded ZIP.
  }
  for (const commit of commits) {
    let framework: VepfState;
    try {
      framework = validateV4(JSON.parse(git('show', `${commit}:./${CONFIG}`)));
    } catch {
      continue; // Deleted or broken in this commit.
    }
    const hash = frameworkHash(framework);
    if (hash === current || found.has(hash)) continue;
    const { legacySnapshot: _a, priorContinuousPlacements: _b, ...rest } = framework;
    found.set(hash, JSON.stringify({ ...rest, paradigms: [], values: {}, evidence: {} }));
  }
  return found;
}

export function frameworkHistory(): Plugin {
  return {
    name: 'framework-history',
    generateBundle() {
      for (const [hash, source] of earlierFrameworks()) {
        this.emitFile({ type: 'asset', fileName: `frameworks/${hash}.json`, source });
      }
    },
    configureServer(server) {
      const frameworks = earlierFrameworks();
      server.middlewares.use((req, res, next) => {
        const hash = /\/frameworks\/([a-z0-9]+)\.json$/.exec(req.url ?? '')?.[1];
        const source = hash ? frameworks.get(hash) : undefined;
        if (!source) return next();
        res.setHeader('Content-Type', 'application/json');
        res.end(source);
      });
    },
  };
}
