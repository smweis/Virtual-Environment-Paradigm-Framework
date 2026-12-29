import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getSessionToken,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from './server/oauthHelpers.ts';
import { buildStandaloneWebsiteHtml } from './src/lib/standaloneSite.ts';
import type { VepfState } from './src/lib/vepf.ts';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_SCOPE = 'public_repo read:user';

const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;

const app = express();
// Required behind AI Studio's TLS-terminating Nginx proxy so Secure cookies are emitted.
app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function parseRepoSlug(raw: unknown): { owner: string; repo: string } | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (trimmed.startsWith('https://github.com/') || trimmed.startsWith('http://github.com/')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname.toLowerCase() !== 'github.com') return null;
      candidate = parsed.pathname.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
    } catch {
      return null;
    }
  } else {
    candidate = candidate.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  }

  const parts = candidate.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const [owner, repo] = parts;
  if (!SAFE_SEGMENT.test(owner) || !SAFE_SEGMENT.test(repo)) return null;
  if (owner === '.' || owner === '..' || repo === '.' || repo === '..') return null;
  return { owner, repo };
}

function sanitizeRepoName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  if (!cleaned || cleaned === '.' || cleaned === '..' || !SAFE_SEGMENT.test(cleaned)) {
    return null;
  }
  return cleaned;
}

async function ghFetch(
  endpoint: string,
  token: string | null,
  options: RequestInit = {},
): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'vepf-typology-editor',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return fetch(`${GITHUB_API_BASE}${endpoint}`, {
    ...options,
    headers,
  });
}

async function upsertRepoFile(
  token: string,
  owner: string,
  repo: string,
  filePath: string,
  content: string,
  message: string,
  branch: string,
): Promise<void> {
  let existingSha: string | undefined;
  const checkResp = await ghFetch(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
    token,
  );
  if (checkResp.ok) {
    const existingData = (await checkResp.json()) as { sha?: string };
    if (existingData.sha) existingSha = existingData.sha;
  }

  const bodyPayload: Record<string, string> = {
    message,
    content: Buffer.from(content, 'utf8').toString('base64'),
    branch,
  };
  if (existingSha) bodyPayload['sha'] = existingSha;

  const putResp = await ghFetch(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}`,
    token,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload),
    },
  );
  if (!putResp.ok) {
    const errText = await putResp.text();
    throw new Error(`GitHub could not write ${filePath}: ${putResp.status} ${errText}`);
  }
}

async function enableGitHubPages(
  token: string,
  owner: string,
  repo: string,
  branch: string,
): Promise<{ pagesUrl: string; enabled: boolean; message?: string }> {
  const pagesUrl = `https://${owner.toLowerCase()}.github.io/${repo}/`;
  const checkResp = await ghFetch(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pages`,
    token,
  );
  if (checkResp.ok) {
    const existing = (await checkResp.json()) as { html_url?: string };
    return { pagesUrl: existing.html_url || pagesUrl, enabled: true };
  }

  const createResp = await ghFetch(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pages`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: { branch, path: '/' },
      }),
    },
  );

  if (createResp.ok || createResp.status === 409) {
    const created = createResp.ok ? ((await createResp.json()) as { html_url?: string }) : {};
    return { pagesUrl: created.html_url || pagesUrl, enabled: true };
  }

  const errData = (await createResp.json().catch(() => ({}))) as { message?: string };
  return {
    pagesUrl,
    enabled: false,
    message:
      errData.message ||
      'Enable GitHub Pages in repository Settings → Pages (branch: main, folder: /).',
  };
}

function buildReadme(state: VepfState, owner: string, repo: string, pagesUrl: string): string {
  const title = state.title || 'Virtual Environment Paradigm Framework';
  const paradigmList = state.paradigms.map((p) => `- **${p.name}**`).join('\n');
  return `# ${title}

Interactive comparative typology website published with the **Virtual Environment Paradigm Framework** editor.

- **Live Website:** ${pagesUrl}
- **Repository:** https://github.com/${owner}/${repo}
- **Editable Configuration:** \`vepf-config.json\` (schema v4, revision \`discrete-v1\`)

## Included Paradigms (${state.paradigms.length})

${paradigmList || '_None configured yet._'}

## Fork & Customize Your Own Version

1. Click **Fork** on GitHub to copy this repository to your account.
2. In your fork, open **Settings → Pages**, set **Source** to **Deploy from a branch**, select \`main\` / \`/\`, and save.
3. Open your live site or import \`vepf-config.json\` into the editor to edit dimensions, paradigms, placements, and evidence records.
`;
}

// 1. OAuth Authorization URL
app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['GITHUB_CLIENT_ID'];
  const clientSecret = process.env['GITHUB_CLIENT_SECRET'];
  if (!clientId || !clientSecret) {
    res.status(500).json({
      error: 'GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are not configured in Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: GITHUB_SCOPE,
    state,
  });
  res.json({ url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}` });
});

// 2. OAuth Callback (register both with and without trailing slash)
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res.status(400).type('html').send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
    return;
  }

  try {
    const tokenResp = await fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env['GITHUB_CLIENT_ID'] || '',
        client_secret: process.env['GITHUB_CLIENT_SECRET'] || '',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(sessionId, tokenData.access_token);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('GitHub OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Could not complete GitHub sign-in.'));
  }
});

// 3. Auth Status + Authenticated GitHub User Profile
app.get('/api/auth/status', async (req, res) => {
  const configured = Boolean(
    process.env['GITHUB_CLIENT_ID'] && process.env['GITHUB_CLIENT_SECRET'],
  );
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.json({ configured, connected: false, user: null });
    return;
  }

  try {
    const userResp = await ghFetch('/user', token);
    if (!userResp.ok) {
      if (userResp.status === 401) {
        deleteSessionToken(sid);
        res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
      }
      res.json({ configured, connected: false, user: null });
      return;
    }
    const profile = (await userResp.json()) as {
      login: string;
      name?: string | null;
      avatar_url?: string;
      html_url?: string;
    };
    res.json({
      configured,
      connected: true,
      user: {
        login: profile.login,
        name: profile.name || profile.login,
        avatarUrl: profile.avatar_url || '',
        profileUrl: profile.html_url || '',
      },
    });
  } catch {
    res.json({ configured, connected: false, user: null });
  }
});

// 4. Logout (CSRF Origin check)
app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// 5. List authenticated user's public repositories
app.get('/api/github/repos', async (req, res) => {
  const token = getSessionToken(req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
  if (!token) {
    res.status(401).json({ error: 'Connect GitHub first.' });
    return;
  }
  try {
    const resp = await ghFetch('/user/repos?sort=updated&per_page=30&type=owner', token);
    if (!resp.ok) {
      res.status(resp.status).json({ error: 'Could not load repositories from GitHub.' });
      return;
    }
    const repos = (await resp.json()) as Array<{
      name: string;
      full_name: string;
      html_url: string;
      description: string | null;
      default_branch: string;
      private: boolean;
      has_pages: boolean;
    }>;
    res.json({
      repos: repos
        .filter((r) => !r.private)
        .map((r) => ({
          name: r.name,
          fullName: r.full_name,
          url: r.html_url,
          description: r.description || '',
          defaultBranch: r.default_branch || 'main',
          hasPages: Boolean(r.has_pages),
        })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to reach GitHub.' });
  }
});

// 6. Load vepf-config.json from any public (or authenticated) GitHub repo
app.get('/api/github/config', async (req, res) => {
  const slug = parseRepoSlug(req.query['repo']);
  if (!slug) {
    res.status(400).json({ error: 'Enter a valid GitHub repository such as owner/repo.' });
    return;
  }
  const token = getSessionToken(req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
  try {
    const resp = await ghFetch(
      `/repos/${encodeURIComponent(slug.owner)}/${encodeURIComponent(slug.repo)}/contents/vepf-config.json`,
      token,
    );
    if (!resp.ok) {
      res
        .status(resp.status === 404 ? 404 : 400)
        .json({ error: `Could not find vepf-config.json in ${slug.owner}/${slug.repo}.` });
      return;
    }
    const data = (await resp.json()) as { content?: string; encoding?: string };
    if (!data.content || data.encoding !== 'base64') {
      res.status(400).json({ error: 'Unsupported file format returned by GitHub.' });
      return;
    }
    const decoded = Buffer.from(data.content, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded) as unknown;
    res.json({ repo: `${slug.owner}/${slug.repo}`, config: parsed });
  } catch {
    res.status(500).json({ error: 'Could not load or parse vepf-config.json from GitHub.' });
  }
});

// 7. Create/Update repo, commit standalone HTML website + vepf-config.json + README, enable GitHub Pages
app.post('/api/github/publish', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const token = getSessionToken(req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
  if (!token) {
    res.status(401).json({ error: 'Connect GitHub before publishing.' });
    return;
  }

  const body = req.body as {
    repoName?: string;
    description?: string;
    mode?: 'create' | 'update';
    state?: VepfState;
  };
  const repoName = sanitizeRepoName(body.repoName);
  if (!repoName) {
    res.status(400).json({ error: 'Enter a valid repository name (letters, numbers, hyphens).' });
    return;
  }
  const state = body.state;
  if (
    !state ||
    state.schemaVersion !== 4 ||
    !Array.isArray(state.groups) ||
    !Array.isArray(state.dimensions) ||
    !Array.isArray(state.paradigms)
  ) {
    res.status(400).json({ error: 'Invalid framework configuration payload.' });
    return;
  }

  try {
    const userResp = await ghFetch('/user', token);
    if (!userResp.ok) {
      res.status(401).json({ error: 'GitHub session expired. Please reconnect.' });
      return;
    }
    const user = (await userResp.json()) as { login: string };
    const owner = user.login;

    let defaultBranch = 'main';
    let repoUrl = `https://github.com/${owner}/${repoName}`;

    if (body.mode === 'update') {
      const existingResp = await ghFetch(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`,
        token,
      );
      if (!existingResp.ok) {
        res.status(404).json({ error: `Repository ${owner}/${repoName} was not found.` });
        return;
      }
      const existingRepo = (await existingResp.json()) as {
        default_branch?: string;
        html_url?: string;
      };
      defaultBranch = existingRepo.default_branch || 'main';
      repoUrl = existingRepo.html_url || repoUrl;
    } else {
      const desc =
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim().slice(0, 200)
          : `${state.title || 'Virtual Environment Paradigm Framework'} — Interactive comparative typology website.`;
      const createResp = await ghFetch('/user/repos', token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: repoName,
          description: desc,
          private: false,
          auto_init: true,
          has_issues: true,
        }),
      });
      if (!createResp.ok) {
        const errJson = (await createResp.json().catch(() => ({}))) as { message?: string };
        res.status(createResp.status === 422 ? 409 : 400).json({
          error:
            createResp.status === 422
              ? `Repository "${repoName}" already exists. Switch to "Update existing" or pick a new name.`
              : errJson.message || 'Could not create repository on GitHub.',
        });
        return;
      }
      const created = (await createResp.json()) as {
        default_branch?: string;
        html_url?: string;
      };
      defaultBranch = created.default_branch || 'main';
      repoUrl = created.html_url || repoUrl;
    }

    const pagesGuess = `https://${owner.toLowerCase()}.github.io/${repoName}/`;
    const html = buildStandaloneWebsiteHtml(state, repoUrl);
    const configJson = JSON.stringify(state, null, 2);
    const readme = buildReadme(state, owner, repoName, pagesGuess);

    await upsertRepoFile(
      token,
      owner,
      repoName,
      'index.html',
      html,
      `Publish standalone ${state.title || 'VEPF'} website`,
      defaultBranch,
    );
    await upsertRepoFile(
      token,
      owner,
      repoName,
      'vepf-config.json',
      configJson,
      'Update VEPF v4 configuration',
      defaultBranch,
    );
    await upsertRepoFile(
      token,
      owner,
      repoName,
      'README.md',
      readme,
      'Update site README with fork instructions',
      defaultBranch,
    );

    const pages = await enableGitHubPages(token, owner, repoName, defaultBranch);
    res.json({
      ok: true,
      owner,
      repo: repoName,
      repoUrl,
      pagesUrl: pages.pagesUrl,
      pagesEnabled: pages.enabled,
      pagesMessage: pages.message || null,
    });
  } catch (err) {
    console.error('GitHub publish error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Publishing to GitHub failed.',
    });
  }
});

// 8. Fork an existing public VEPF repository and optionally push customized state + enable Pages
app.post('/api/github/fork', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const token = getSessionToken(req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
  if (!token) {
    res.status(401).json({ error: 'Connect GitHub before forking.' });
    return;
  }

  const body = req.body as {
    sourceRepo?: string;
    newName?: string;
    applyCurrentState?: boolean;
    state?: VepfState;
  };
  const slug = parseRepoSlug(body.sourceRepo);
  if (!slug) {
    res.status(400).json({ error: 'Enter a valid GitHub repository (e.g. owner/repo).' });
    return;
  }

  const forkPayload: Record<string, string> = {};
  if (body.newName && body.newName.trim()) {
    const cleanName = sanitizeRepoName(body.newName);
    if (!cleanName) {
      res.status(400).json({ error: 'Enter a valid name for the forked repository.' });
      return;
    }
    forkPayload['name'] = cleanName;
  }

  try {
    const forkResp = await ghFetch(
      `/repos/${encodeURIComponent(slug.owner)}/${encodeURIComponent(slug.repo)}/forks`,
      token,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(forkPayload),
      },
    );
    if (!forkResp.ok) {
      const errJson = (await forkResp.json().catch(() => ({}))) as { message?: string };
      res.status(forkResp.status === 404 ? 404 : 400).json({
        error: errJson.message || `Could not fork ${slug.owner}/${slug.repo}.`,
      });
      return;
    }
    const forked = (await forkResp.json()) as {
      name: string;
      owner: { login: string };
      html_url: string;
      default_branch: string;
    };

    const owner = forked.owner.login;
    const repo = forked.name;
    const branch = forked.default_branch || 'main';
    const repoUrl = forked.html_url || `https://github.com/${owner}/${repo}`;

    // Give GitHub a brief moment to initialize the fork tree when committing immediately.
    if (body.applyCurrentState && body.state?.schemaVersion === 4) {
      await new Promise((resolve) => setTimeout(resolve, 1800));
      const pagesGuess = `https://${owner.toLowerCase()}.github.io/${repo}/`;
      await upsertRepoFile(
        token,
        owner,
        repo,
        'index.html',
        buildStandaloneWebsiteHtml(body.state, repoUrl),
        `Customize forked ${body.state.title || 'VEPF'} website`,
        branch,
      );
      await upsertRepoFile(
        token,
        owner,
        repo,
        'vepf-config.json',
        JSON.stringify(body.state, null, 2),
        'Update VEPF v4 configuration on fork',
        branch,
      );
      await upsertRepoFile(
        token,
        owner,
        repo,
        'README.md',
        buildReadme(body.state, owner, repo, pagesGuess),
        'Update README on fork',
        branch,
      );
    }

    const pages = await enableGitHubPages(token, owner, repo, branch);
    res.json({
      ok: true,
      owner,
      repo,
      repoUrl,
      pagesUrl: pages.pagesUrl,
      pagesEnabled: pages.enabled,
      pagesMessage: pages.message || null,
    });
  } catch (err) {
    console.error('GitHub fork error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Forking repository failed.',
    });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
