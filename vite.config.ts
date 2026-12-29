import fs from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { frameworkHistory } from './frameworkHistory.ts';
import { validateV4 } from './src/lib/vepf.ts';

// Stop the build when vepf-config.json is broken, so a bad upload never replaces a working site.
function checkConfig(): void {
  try {
    validateV4(JSON.parse(fs.readFileSync('vepf-config.json', 'utf8')));
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`vepf-config.json could not be used: ${reason}`);
  }
}

export default defineConfig(() => {
  checkConfig();
  return {
    // Relative paths let a copy work under any repository name.
    base: './',
    plugins: [react(), tailwindcss(), frameworkHistory()],
    define: {
      // GitHub Actions sets GITHUB_REPOSITORY to "owner/repo".
      __SITE_REPO__: JSON.stringify(process.env['GITHUB_REPOSITORY'] ?? ''),
    },
  };
});
