import rawConfig from '../../vepf-config.json';
import { deepClone, loadImportedConfig, validateV4, type VepfState } from './vepf.ts';

/** The main site's repository. */
export const TEMPLATE_REPO = 'smweis/Virtual-Environment-Paradigm-Framework';

/** The "owner/repo" this site was published from. Empty when running locally. */
export const SITE_REPO: string = __SITE_REPO__;

/** File name must match the config at the top of the repository. */
export const CONFIG_FILE_NAME = 'vepf-config.json';

const published = validateV4(rawConfig);

/** The framework stored in vepf-config.json: what every visitor sees by default. */
export const publishedState = (): VepfState => deepClone(published);

/** Load a v4 or v3 file. v3 files are mapped onto this site's published framework. */
export const importConfig = (raw: unknown): VepfState =>
  loadImportedConfig(raw, publishedState());

export const configToJson = (state: VepfState): string => `${JSON.stringify(state, null, 2)}\n`;

// Every project site of one GitHub account shares browser storage, so the path keeps them apart.
const DRAFT_KEY = `vepf-v4-draft:${window.location.pathname.replace(/index\.html$/, '')}`;

const isPublished = (state: VepfState): boolean =>
  JSON.stringify(validateV4(state)) === JSON.stringify(published);

/** The owner's unpublished edits in this browser, or null when there are none. */
export function loadDraft(): VepfState | null {
  try {
    const saved = window.localStorage.getItem(DRAFT_KEY);
    if (!saved) return null;
    const draft = validateV4(JSON.parse(saved));
    if (!isPublished(draft)) return draft;
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Unreadable or unavailable storage: show the published framework.
  }
  return null;
}

export function saveDraft(state: VepfState): void {
  window.localStorage.setItem(DRAFT_KEY, JSON.stringify(state));
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage unavailable, so there is nothing to clear.
  }
}
