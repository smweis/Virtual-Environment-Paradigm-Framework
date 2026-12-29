import { useEffect, useRef, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { primaryButton, secondaryButton, titleClass } from './components/ui.tsx';
import { framework, useEntry } from './lib/entries.ts';
import { createDraft, useMine } from './lib/mine.ts';
import { PAPER } from './lib/paper.ts';
import { createHref, go, useRoute } from './lib/route.ts';
import { AboutPage } from './pages/AboutPage.tsx';
import { ComparePage } from './pages/ComparePage.tsx';
import { CreatePage } from './pages/CreatePage.tsx';
import { LibraryPage } from './pages/LibraryPage.tsx';
import { ViewPage } from './pages/ViewPage.tsx';

function Problem({ title, message }: { title: string; message: string }) {
  return (
    <div className="atlas-plate p-9">
      <h1 className={titleClass}>{title}</h1>
      <p className="mt-3 text-[15px] text-muted">{message}</p>
      <a href="#/" className={`${secondaryButton} mt-6`}>
        Go to the library
      </a>
    </div>
  );
}

function View({ refId }: { refId: string }) {
  const { entry, error } = useEntry(refId);
  useEffect(() => {
    if (entry) document.title = `${entry.content.name} · ${framework.title}`;
  }, [entry]);
  if (error) return <Problem title="Can’t open this paradigm" message={error} />;
  return entry && <ViewPage key={refId} entry={entry} />;
}

function Create({ id }: { id: string | null }) {
  const { drafts } = useMine();
  const started = useRef(false);
  useEffect(() => {
    if (id || started.current) return;
    started.current = true;
    // An untouched draft is reused, so opening this page repeatedly doesn't pile them up.
    const untouched = drafts.find(
      ({ content: c }) =>
        !c.name && !c.summary && !c.source && !Object.keys(c.values).length &&
        !Object.values(c.evidence).some((records) => records.length),
    );
    go(createHref(untouched?.id ?? createDraft()), true);
  }, [id, drafts]);
  if (!id) return null;
  const draft = drafts.find((d) => d.id === id);
  if (!draft) {
    return (
      <Problem
        title="Draft not found"
        message="Drafts are saved only in the browser they were made in, until they are finished or deleted."
      />
    );
  }
  return <CreatePage key={id} draft={draft} />;
}

export default function App() {
  const route = useRoute();
  const place = route.page === 'view' ? route.ref : route.page;

  useEffect(() => {
    window.scrollTo({ top: 0 });
    const names = { library: '', view: '', compare: 'Compare', create: 'Create', about: 'About' };
    const name = names[route.page];
    document.title = name ? `${name} · ${framework.title}` : framework.title;
  }, [place]);

  const navLink = (href: string, label: ReactNode, active: boolean) => (
    <a
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`text-sm transition-colors ${
        active ? 'font-semibold text-accent' : 'font-medium text-muted hover:text-ink'
      }`}
    >
      {label}
    </a>
  );

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="no-print sticky top-0 z-30 border-b border-rule bg-surface/92 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center gap-x-8 gap-y-2 px-5 py-3 sm:px-8 lg:h-16 lg:py-0">
          <a
            href="#/"
            className="w-full font-serif text-base font-semibold tracking-tight text-ink sm:text-xl lg:mr-auto lg:w-auto"
          >
            {framework.title}
          </a>
          <nav aria-label="Main" className="mr-auto flex items-center gap-5 sm:gap-8 lg:mr-0">
            {navLink('#/', 'Library', route.page === 'library' || route.page === 'view')}
            {navLink('#/compare', 'Compare', route.page === 'compare')}
            {navLink(
              '#/about',
              <>
                About<span className="sr-only sm:not-sr-only"> the framework</span>
              </>,
              route.page === 'about',
            )}
          </nav>
          <a
            href={createHref()}
            aria-current={route.page === 'create' ? 'page' : undefined}
            className={`${primaryButton} px-3! py-2! sm:px-4!`}
          >
            <Plus className="hidden h-4 w-4 sm:block" aria-hidden="true" />
            Create
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 pb-20 pt-9 sm:px-8">
        {route.page === 'library' && <LibraryPage />}
        {route.page === 'view' && <View refId={route.ref} />}
        {route.page === 'compare' && <ComparePage a={route.a} b={route.b} />}
        {route.page === 'create' && <Create key={route.id} id={route.id} />}
        {route.page === 'about' && <AboutPage />}
      </main>

      <footer className="no-print border-t border-rule">
        <div className="mx-auto flex max-w-[1120px] flex-wrap justify-between gap-x-6 gap-y-2 px-5 py-6 text-sm text-muted sm:px-8">
          <a href="#/about" className="hover:text-ink hover:underline">
            About the framework
          </a>
          <a
            href={PAPER.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-ink hover:underline"
          >
            {PAPER.authors}, {PAPER.where}
          </a>
        </div>
      </footer>
    </div>
  );
}
