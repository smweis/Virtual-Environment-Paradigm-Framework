import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  GitFork,
  Globe,
  LogOut,
  RefreshCw,
  X,
} from 'lucide-react';
import { buildStandaloneWebsiteHtml } from '../lib/standaloneSite.ts';
import { downloadBlob, loadImportedConfig, type VepfState } from '../lib/vepf.ts';

interface GitHubUser {
  login: string;
  name: string;
  avatarUrl: string;
  profileUrl: string;
}

interface AuthStatus {
  configured: boolean;
  connected: boolean;
  user: GitHubUser | null;
}

interface GitHubRepo {
  name: string;
  fullName: string;
  url: string;
  description: string;
  defaultBranch: string;
  hasPages: boolean;
}

interface PublishResult {
  repoUrl: string;
  pagesUrl: string;
  pagesEnabled: boolean;
  pagesMessage: string | null;
  action: 'published' | 'forked';
}

interface GitHubModalProps {
  open: boolean;
  state: VepfState;
  onClose: () => void;
  onImportState: (next: VepfState, sourceLabel: string) => void;
  onStatus: (msg: string) => void;
}

type ModalTab = 'publish' | 'fork' | 'import';

function isSafeGitHubUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'github.com' || host.endsWith('.github.io');
  } catch {
    return false;
  }
}

export function GitHubModal({
  open,
  state,
  onClose,
  onImportState,
  onStatus,
}: GitHubModalProps) {
  const [tab, setTab] = useState<ModalTab>('publish');
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);

  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);

  // Publish form
  const [publishMode, setPublishMode] = useState<'create' | 'update'>('create');
  const [repoName, setRepoName] = useState('vepf-framework-site');
  const [repoDesc, setRepoDesc] = useState(
    'Interactive Virtual Environment Paradigm Framework comparative typology website.',
  );
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<PublishResult | null>(null);

  // Fork form
  const [forkSource, setForkSource] = useState('');
  const [forkNewName, setForkNewName] = useState('');
  const [applyEditsOnFork, setApplyEditsOnFork] = useState(true);

  // Import from GitHub form
  const [importSource, setImportSource] = useState('');
  const [importing, setImporting] = useState(false);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const fetchAuthStatus = useCallback(async () => {
    setLoadingAuth(true);
    try {
      const resp = await fetch('/api/auth/status', { credentials: 'include' });
      if (resp.ok) {
        const data = (await resp.json()) as AuthStatus;
        setAuth(data);
        return data;
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoadingAuth(false);
    }
    return null;
  }, []);

  const fetchRepos = useCallback(async () => {
    setLoadingRepos(true);
    try {
      const resp = await fetch('/api/github/repos', { credentials: 'include' });
      if (resp.ok) {
        const data = (await resp.json()) as { repos: GitHubRepo[] };
        setRepos(data.repos || []);
      }
    } catch {
      // Keep previous list
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setResult(null);
    void fetchAuthStatus().then((status) => {
      if (status?.connected) void fetchRepos();
    });
  }, [open, fetchAuthStatus, fetchRepos]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      const type = (event.data as { type?: string; error?: string } | null)?.type;
      if (type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        void fetchAuthStatus().then((status) => {
          if (status?.connected) {
            onStatus(`Connected GitHub as ${status.user?.login ?? 'user'}`);
            void fetchRepos();
          }
        });
      } else if (type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError((event.data as { error?: string }).error || 'GitHub authentication failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [fetchAuthStatus, fetchRepos, onStatus, stopPolling]);

  if (!open) return null;

  const callbackUrl = `${window.location.origin}/auth/callback`;

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleConnect = async () => {
    setError(null);
    setConnecting(true);
    try {
      const resp = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'Could not start GitHub sign-in.');
      }
      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=720');
      if (!popup) {
        setConnecting(false);
        setError('Popups are blocked. Allow popups for this site and try again.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        const status = await fetchAuthStatus();
        if (status?.connected) {
          onStatus(`Connected GitHub as ${status.user?.login ?? 'user'}`);
          void fetchRepos();
        }
      }, 500);
    } catch (err) {
      setConnecting(false);
      setError(err instanceof Error ? err.message : 'GitHub sign-in failed.');
    }
  };

  const handleLogout = async () => {
    setError(null);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      setAuth((prev) => (prev ? { ...prev, connected: false, user: null } : null));
      setRepos([]);
      setResult(null);
      onStatus('Disconnected from GitHub.');
    } catch {
      setError('Could not sign out cleanly.');
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);
    try {
      const resp = await fetch('/api/github/publish', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: publishMode,
          repoName,
          description: repoDesc,
          state,
        }),
      });
      const data = (await resp.json()) as {
        repoUrl?: string;
        pagesUrl?: string;
        pagesEnabled?: boolean;
        pagesMessage?: string | null;
        error?: string;
      };
      if (!resp.ok || !data.repoUrl || !data.pagesUrl) {
        throw new Error(data.error || 'Could not publish website to GitHub.');
      }
      setResult({
        repoUrl: data.repoUrl,
        pagesUrl: data.pagesUrl,
        pagesEnabled: Boolean(data.pagesEnabled),
        pagesMessage: data.pagesMessage ?? null,
        action: 'published',
      });
      void fetchRepos();
      onStatus(`Published ${repoName} to GitHub.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFork = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);
    try {
      const resp = await fetch('/api/github/fork', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceRepo: forkSource,
          newName: forkNewName,
          applyCurrentState: applyEditsOnFork,
          state: applyEditsOnFork ? state : undefined,
        }),
      });
      const data = (await resp.json()) as {
        repoUrl?: string;
        pagesUrl?: string;
        pagesEnabled?: boolean;
        pagesMessage?: string | null;
        error?: string;
      };
      if (!resp.ok || !data.repoUrl || !data.pagesUrl) {
        throw new Error(data.error || 'Could not fork repository.');
      }
      setResult({
        repoUrl: data.repoUrl,
        pagesUrl: data.pagesUrl,
        pagesEnabled: Boolean(data.pagesEnabled),
        pagesMessage: data.pagesMessage ?? null,
        action: 'forked',
      });
      void fetchRepos();
      onStatus('Repository forked to your GitHub account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fork failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportFromGitHub = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setImporting(true);
    try {
      const resp = await fetch(
        `/api/github/config?repo=${encodeURIComponent(importSource.trim())}`,
        { credentials: 'include' },
      );
      const data = (await resp.json()) as { repo?: string; config?: unknown; error?: string };
      if (!resp.ok || !data.config) {
        throw new Error(data.error || 'Could not fetch vepf-config.json from GitHub.');
      }
      const next = loadImportedConfig(data.config);
      onImportState(next, data.repo || importSource.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadStandalone = () => {
    const html = buildStandaloneWebsiteHtml(state);
    downloadBlob('index.html', new Blob([html], { type: 'text/html;charset=utf-8' }));
    onStatus('Downloaded standalone index.html website bundle.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-rule bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-rule px-6 py-5">
          <div>
            <h2 id="github-modal-title" className="font-serif text-2xl font-semibold text-ink">
              Publish & fork on GitHub
            </h2>
            <p className="mt-1 text-sm text-muted">
              Deploy a standalone interactive typology site to GitHub Pages, fork another lab’s
              framework, or load a shared configuration directly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GitHub panel"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-band hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Account bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-paper px-6 py-3">
          {loadingAuth && !auth ? (
            <span className="text-xs text-muted">Checking GitHub connection...</span>
          ) : auth?.connected && auth.user ? (
            <>
              <div className="flex items-center gap-2.5 text-sm">
                {auth.user.avatarUrl && (
                  <img
                    src={auth.user.avatarUrl}
                    alt={auth.user.login}
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 rounded-full border border-rule object-cover"
                  />
                )}
                <span className="font-semibold text-ink">{auth.user.name}</span>
                <span className="font-mono text-xs text-muted">@{auth.user.login}</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-band"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Disconnect
              </button>
            </>
          ) : (
            <>
              <span className="text-xs text-muted">
                {auth && !auth.configured
                  ? 'GitHub OAuth is not configured yet for this instance.'
                  : 'Connect your GitHub account to create, update, or fork websites.'}
              </span>
              {auth?.configured !== false && (
                <button
                  type="button"
                  onClick={handleConnect}
                  disabled={connecting}
                  className="inline-flex items-center gap-1.5 rounded-md bg-ink px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#232b3b] disabled:opacity-60"
                >
                  <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                  {connecting ? 'Connecting...' : 'Connect GitHub'}
                </button>
              )}
            </>
          )}
        </div>

        {/* Navigation tabs */}
        <div className="flex border-b border-rule px-6">
          {(
            [
              ['publish', 'Publish website', Globe],
              ['fork', 'Fork repository', GitFork],
              ['import', 'Load from GitHub', Download],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setError(null);
                  setResult(null);
                }}
                className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-accent text-accent'
                    : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {auth && !auth.configured && tab !== 'import' && (
            <div className="mb-5 rounded-md border border-rule bg-band p-4 text-xs leading-relaxed text-ink">
              <p className="font-semibold">One-time GitHub OAuth setup</p>
              <p className="mt-1 text-muted">
                Create an OAuth App in GitHub Developer Settings, add the callback URL below, then
                set <code className="font-mono text-ink">GITHUB_CLIENT_ID</code> and{' '}
                <code className="font-mono text-ink">GITHUB_CLIENT_SECRET</code> in Settings →
                Secrets.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded border border-rule bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink">
                  {callbackUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopyCallback}
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-rule-strong bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:bg-band-accent"
                >
                  {copiedCallback ? (
                    <>
                      <Check className="h-3 w-3 text-success" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy URL
                    </>
                  )}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
                <span className="text-muted">Or deploy manually with zero setup:</span>
                <button
                  type="button"
                  onClick={handleDownloadStandalone}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-3 py-1.5 font-semibold text-ink hover:border-accent hover:bg-band-accent"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download standalone index.html
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-[#e3b9b5] bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
            >
              {error}
            </div>
          )}

          {result && (
            <div className="mb-5 rounded-md border border-[#b9decb] bg-success-soft p-4 text-sm text-ink">
              <p className="font-semibold text-success">
                {result.action === 'published'
                  ? 'Website published to GitHub'
                  : 'Repository forked to your account'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink/80">
                {result.pagesEnabled
                  ? 'GitHub Pages is enabled. New sites typically become live within 1–2 minutes.'
                  : result.pagesMessage ||
                    'Enable GitHub Pages in repository Settings → Pages (branch: main, folder: /).'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {isSafeGitHubUrl(result.repoUrl) && (
                  <a
                    href={result.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-accent"
                  >
                    Open repository
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
                {isSafeGitHubUrl(result.pagesUrl) && (
                  <a
                    href={result.pagesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                  >
                    Open live website
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}

          {tab === 'publish' && (
            <form onSubmit={handlePublish} className="space-y-4">
              <div className="inline-flex rounded-md bg-band p-1">
                <button
                  type="button"
                  onClick={() => setPublishMode('create')}
                  className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                    publishMode === 'create'
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  Create new repository
                </button>
                <button
                  type="button"
                  onClick={() => setPublishMode('update')}
                  className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                    publishMode === 'update'
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  Update existing repository
                </button>
              </div>

              {publishMode === 'update' && auth?.connected ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="gh-existing-repo" className="text-xs font-medium text-muted">
                      Select one of your public repositories
                    </label>
                    <button
                      type="button"
                      onClick={fetchRepos}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${loadingRepos ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      Refresh
                    </button>
                  </div>
                  <select
                    id="gh-existing-repo"
                    value={repoName}
                    onChange={(e) => setRepoName(e.target.value)}
                    className="w-full rounded-md border border-rule bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="">Choose a repository...</option>
                    {repos.map((r) => (
                      <option key={r.fullName} value={r.name}>
                        {r.name}
                        {r.hasPages ? ' (Pages active)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
                  <span>Repository name</span>
                  <input
                    type="text"
                    required
                    value={repoName}
                    onChange={(e) => setRepoName(e.target.value)}
                    placeholder="vepf-framework-site"
                    className="w-full rounded-md border border-rule bg-surface px-3 py-2 font-mono text-sm text-ink"
                  />
                </label>
              )}

              {publishMode === 'create' && (
                <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
                  <span>Repository description</span>
                  <input
                    type="text"
                    value={repoDesc}
                    onChange={(e) => setRepoDesc(e.target.value)}
                    className="w-full rounded-md border border-rule bg-surface px-3 py-2 text-sm font-normal text-ink"
                  />
                </label>
              )}

              <div className="rounded-md bg-paper p-3.5 text-xs leading-relaxed text-muted">
                Commits three files to a public repository (required for free GitHub Pages):{' '}
                <code className="font-mono text-ink">index.html</code> (interactive standalone
                website), <code className="font-mono text-ink">vepf-config.json</code> (editable v4
                schema), and <code className="font-mono text-ink">README.md</code> (fork guide).
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadStandalone}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-band"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download HTML instead
                </button>
                <button
                  type="submit"
                  disabled={!auth?.connected || submitting || !repoName.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  {submitting
                    ? 'Publishing...'
                    : publishMode === 'create'
                      ? 'Publish to GitHub Pages'
                      : 'Update published site'}
                </button>
              </div>
            </form>
          )}

          {tab === 'fork' && (
            <form onSubmit={handleFork} className="space-y-4">
              <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
                <span>Source GitHub repository URL or owner/repo</span>
                <input
                  type="text"
                  required
                  value={forkSource}
                  onChange={(e) => setForkSource(e.target.value)}
                  placeholder="https://github.com/username/vepf-framework-site"
                  className="w-full rounded-md border border-rule bg-surface px-3 py-2 font-mono text-sm text-ink"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
                <span>Optional new repository name on your account</span>
                <input
                  type="text"
                  value={forkNewName}
                  onChange={(e) => setForkNewName(e.target.value)}
                  placeholder="Leave blank to keep original name"
                  className="w-full rounded-md border border-rule bg-surface px-3 py-2 font-mono text-sm text-ink"
                />
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={applyEditsOnFork}
                  onChange={(e) => setApplyEditsOnFork(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
                />
                <span className="leading-relaxed">
                  Push my current workspace edits (
                  <strong className="font-semibold">{state.paradigms.length} paradigms</strong>,{' '}
                  <strong className="font-semibold">{state.dimensions.length} dimensions</strong>)
                  into the forked repository and enable GitHub Pages.
                </span>
              </label>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={!auth?.connected || submitting || !forkSource.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <GitFork className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Forking...' : 'Fork & publish website'}
                </button>
              </div>
            </form>
          )}

          {tab === 'import' && (
            <form onSubmit={handleImportFromGitHub} className="space-y-4">
              <p className="text-sm text-muted">
                Pull <code className="font-mono text-xs text-ink">vepf-config.json</code> from any
                public GitHub repository to load and customize another team’s typology inside this
                editor.
              </p>
              <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
                <span>GitHub repository URL or owner/repo</span>
                <input
                  type="text"
                  required
                  value={importSource}
                  onChange={(e) => setImportSource(e.target.value)}
                  placeholder="owner/vepf-framework-site"
                  className="w-full rounded-md border border-rule bg-surface px-3 py-2 font-mono text-sm text-ink"
                />
              </label>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={importing || !importSource.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {importing ? 'Loading...' : 'Load configuration'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
