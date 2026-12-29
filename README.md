# Virtual Environment Paradigm Framework

A website for describing navigation paradigms on one shared set of dimensions. The framework is introduced in [Weisberg & Schinazi (2026)](https://www.psyarxiv.org/preprint/nucg3/v1).

Visitors can do three things:

- **View** a paradigm from the library.
- **Compare** any two paradigms.
- **Create** their own by answering one question per dimension.

Everything on the site is locked. The only thing anyone can edit is their own unfinished draft, which is saved in their browser.

Any paradigm, comparison or the whole library can be downloaded as a JSON file with **Download data**. Answers are written out in words, `null` means not classified, and the file includes the definition of every dimension.

## How a new paradigm is shared

When someone finishes a paradigm, they get a link that contains the whole thing. Anyone with the link can view it and compare it, and no account is needed. Changing anything produces a different link, so a shared paradigm never changes.

If the link is lost, the paradigm can't be recovered, unless it is also in the library.

## Reviewing submissions

**Submit to the library** opens a filled-in issue in this repository. Within a minute or so it becomes a pull request, and GitHub emails you about it.

1. Open the pull request and click **Open the paradigm** to see it on the site.
2. To approve it, click **Merge pull request**. The site updates within a few minutes.
3. To decline it, click **Close pull request**. The issue it came from closes too, with a short note to the submitter. To give a reason, comment on the issue first.

A submission with the same name as a paradigm in the library is a new version of it. The pull request says so and links to a comparison of the two. Merging it replaces the old version.

The submitter can't change a paradigm once its pull request is open. Until you approve it, its page on the site is marked **Not reviewed**.

If you don't get emails, check that you're watching this repository (the **Watch** button at the top) and that email is turned on in your GitHub [notification settings](https://github.com/settings/notifications).

## Editing the framework

Add `?admin=1` to the site's address to open the framework editor. You can change the dimensions, and rename or remove paradigms. When you're done, follow the steps under **Publish**.

The address isn't secret, but that's safe: edits stay in the browser until someone with access to this repository uploads the file.

**Changing a dimension's type or answers clears it for every paradigm in the library.** Rewording a name or definition doesn't. Share links made earlier still open, using the framework version they were made with. This relies on the Git history of `vepf-config.json`, so don't erase it.

To undo a change, open `vepf-config.json` on GitHub, click **History**, and restore an earlier version.

## First-time setup

1. In **Settings → Pages**, set **Source** to **GitHub Actions**.
2. In **Settings → Actions → General**, under **Workflow permissions**, tick **Allow GitHub Actions to create and approve pull requests**. Submissions need this.
3. In the **Actions** tab, choose **Publish website** and click **Run workflow**.

The site's address then appears in **Settings → Pages**.

Share links include that address. If you ever move the site, make sure the old address forwards to the new one.

## Using different dimensions

If your lab needs its own set of dimensions, make a separate site: click **Use this template**, then **Create a new repository**, keep it **Public**, and follow the setup steps above. Your site has its own library and its own submissions, and never affects this one.

## For developers

```
npm install
npm run dev
```

- `vepf-config.json`: the framework and the library.
- `src/pages/`: the Library, View, Compare, Create and About screens.
- `src/admin/`: the framework editor.
- `src/lib/data.ts`: the JSON files visitors can download.
- `src/lib/share.ts`: how share links are written and read.
- `frameworkHistory.ts`: publishes earlier framework versions for old links.
- `scripts/`: turns submissions into pull requests.
- `.github/workflows/`: publishing, and handling submissions.
- `reference/`: the original figure and an earlier editor. Neither is published.
