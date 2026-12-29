// Adds a submitted paradigm to vepf-config.json. Run by submissions.sh with plain Node, so it
// needs no installed packages.
//
// Reads the submission from SUBMISSION. Writes the pull request's title and text to TITLE_FILE and
// BODY_FILE. If the submission can't be used, it writes the reason to BODY_FILE and fails.
import fs from 'node:fs';
import { decodeShare, frameworkHash, frameworkWith } from '../src/lib/share.ts';
import { hasValue, validateV4 } from '../src/lib/vepf.ts';

const CONFIG = 'vepf-config.json';

function write(variable: string, text: string): void {
  const file = process.env[variable];
  if (file) fs.writeFileSync(file, `${text}\n`);
}

const same = (a: string, b: string): boolean =>
  a.trim().toLowerCase().replace(/\s+/g, ' ') === b.trim().toLowerCase().replace(/\s+/g, ' ');

async function main(): Promise<void> {
  const library = validateV4(JSON.parse(fs.readFileSync(CONFIG, 'utf8')));
  const code = /#\/s\/([A-Za-z0-9_-]+)/.exec(process.env['SUBMISSION'] ?? '')?.[1];
  if (!code) {
    throw new Error('There is no paradigm link in this issue. Edit it to include the full link.');
  }

  const { content } = await decodeShare(code, async (hash) =>
    hash === frameworkHash(library) ? library : null,
  ).catch((err: unknown) => {
    const message = err instanceof Error ? err.message : '';
    throw new Error(
      message.includes('framework version')
        ? 'This paradigm uses an earlier version of the framework. Open its link, choose “Start a new paradigm from this one”, finish it, and submit the new link.'
        : message,
    );
  });

  // The same name means a new version of a paradigm that is already in the library.
  const existing = library.paradigms.find((p) => same(p.name, content.name));
  let id = existing?.id;
  if (!id) {
    const slug =
      content.name
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 50) || 'paradigm';
    const taken = new Set(library.paradigms.map((p) => p.id));
    id = slug;
    for (let n = 2; taken.has(id); n++) id = `${slug}-${n}`;
  }

  const added = frameworkWith(library, id, content);
  const paradigm = added.paradigms[0];
  const next = validateV4({
    ...library,
    paradigms: existing
      ? library.paradigms.map((p) => (p.id === id ? paradigm : p))
      : [...library.paradigms, paradigm],
    values: { ...library.values, [id]: added.values[id] },
    evidence: { ...library.evidence, [id]: added.evidence[id] },
  });
  fs.writeFileSync(CONFIG, `${JSON.stringify(next, null, 2)}\n`);

  // Links are rebuilt for this site: the one in the issue could point anywhere.
  const [owner, repo] = (process.env['GITHUB_REPOSITORY'] ?? 'owner/repo').split('/');
  const site = `https://${owner.toLowerCase()}.github.io/${repo}/`;
  const dims = library.dimensions.filter((d) => d.type !== 'evidence');
  const answered = dims.filter((d) => hasValue(content.values[d.id])).length;

  // GitHub gives @ and # a meaning in titles, so a submitted name can't include them here.
  const name = content.name.replace(/[@#\s]+/g, ' ').trim() || 'Unnamed paradigm';
  write('TITLE_FILE', `${existing ? 'Update' : 'Add'} paradigm: ${name}`);
  write(
    'BODY_FILE',
    [
      `### [Open the paradigm](${site}#/s/${code})`,
      '',
      ...(existing
        ? [
            `⚠️ **This replaces a paradigm that is already in the library.** [Compare the two](${site}#/compare/l.${id}/s.${code})`,
            '',
          ]
        : []),
      `- ${answered} of ${dims.length} dimensions classified`,
      `- Description: ${content.summary ? 'yes' : 'missing'}`,
      `- Citation or link: ${content.source ? 'yes' : 'missing'}`,
      '',
      '**To approve it,** click **Merge pull request** below. The site updates within a few minutes.',
      '**To decline it,** click **Close pull request**. The issue it came from closes too. To give a reason, comment on the issue first.',
    ].join('\n'),
  );
}

main().catch((err: unknown) => {
  const reason =
    err instanceof Error && err.message ? err.message : 'This submission could not be read.';
  console.log(reason);
  write('BODY_FILE', reason);
  process.exitCode = 1;
});
