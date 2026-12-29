#!/usr/bin/env bash
# Turns submitted paradigms into pull requests. Run by .github/workflows/library.yml.
#
#   submissions.sh propose   Opens a pull request for the issue in $ISSUE and $SUBMISSION.
#   submissions.sh refresh   Updates waiting pull requests after the library has changed.
#   submissions.sh decline   Closes the issue behind the pull request in $PR_URL and $BRANCH, which
#                            was closed without merging.
set -euo pipefail

work=$(mktemp -d)
export TITLE_FILE="$work/title" BODY_FILE="$work/body"
config=vepf-config.json

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

# Puts a branch at the newest version of main with the submission added. Fails with a reason in
# $BODY_FILE if the submission can't be used, or returns 2 if the library already has it.
prepare() {
  git checkout --quiet --force -B "$1" origin/main || return 1
  node scripts/library.ts || return 1
  if git diff --quiet -- "$config"; then return 2; fi
  git commit --quiet --message "Add a paradigm submitted in #$2" -- "$config"
}

propose() {
  local branch="submission/$ISSUE" status=0 opened url
  opened=$(gh pr list --head "$branch" --state all --json number --jq length)
  if [ "$opened" != 0 ]; then
    echo "This issue already has a pull request, which editing the issue doesn't change."
    return
  fi
  git fetch --quiet origin main
  prepare "$branch" "$ISSUE" || status=$?
  if [ "$status" = 2 ]; then
    gh issue comment "$ISSUE" --body "This exact paradigm is already in the library."
    return
  elif [ "$status" != 0 ]; then
    gh issue comment "$ISSUE" --body-file "$BODY_FILE"
    return
  fi
  git push --quiet --force origin "$branch"
  printf '\nCloses #%s\n' "$ISSUE" >> "$BODY_FILE"
  if ! url=$(gh pr create --base main --head "$branch" --title "$(cat "$TITLE_FILE")" --body-file "$BODY_FILE"); then
    gh issue comment "$ISSUE" --body "This submission is ready, but the pull request couldn't be opened. **For the site owner:** in Settings > Actions > General, tick **Allow GitHub Actions to create and approve pull requests**. Then open the failed run in the Actions tab and choose **Re-run jobs**."
    return 1
  fi
  # Asking the owner to review makes GitHub notify them. This isn't possible for organizations.
  gh api --silent "repos/$GITHUB_REPOSITORY/pulls/${url##*/}/requested_reviewers" \
    -f "reviewers[]=$GITHUB_REPOSITORY_OWNER" || true
  gh issue comment "$ISSUE" --body "Thank you! This is waiting for review in $url"
}

# Tells the submitter why, on the issue they opened, and closes it. Does nothing if it is closed.
close_issue() {
  local state
  state=$(gh issue view "$1" --json state --jq .state)
  if [ "$state" = OPEN ]; then
    gh issue close "$1" --reason "not planned" --comment "$2"
  fi
}

decline() {
  local issue="${BRANCH#submission/}"
  if ! [[ "$issue" =~ ^[0-9]+$ ]]; then
    echo "This pull request didn't come from a submission."
    return
  fi
  close_issue "$issue" "Thank you for submitting this. It wasn't added to the library. If there is a reason, you'll find it here or in $PR_URL. Your link still works, and you're welcome to submit a new version."
}

refresh() {
  local number branch status merged
  git fetch --quiet origin
  # Pull requests from forks are left alone, whatever their branch is called.
  gh pr list --state open --limit 200 --json number,headRefName,isCrossRepository \
    --jq '.[] | select(.isCrossRepository | not) | select(.headRefName | startswith("submission/")) | "\(.number) \(.headRefName)"' \
    > "$work/open"
  while read -r number branch <&3; do
    SUBMISSION=$(gh pr view "$number" --json body --jq .body)
    export SUBMISSION
    status=0
    prepare "$branch" "${branch#submission/}" || status=$?
    if [ "$status" = 2 ]; then
      gh pr close "$number" --comment "This exact paradigm is already in the library."
      close_issue "${branch#submission/}" "This exact paradigm is already in the library."
    elif [ "$status" != 0 ]; then
      gh pr close "$number" --comment "$(cat "$BODY_FILE")"
      close_issue "${branch#submission/}" "$(cat "$BODY_FILE")"
    else
      # Leave it alone if merging it as it is would give the same result.
      merged=$(git merge-tree --write-tree origin/main "origin/$branch" 2>/dev/null) || merged=
      if [ -z "$merged" ] || ! git diff --quiet "$merged" HEAD -- "$config"; then
        git push --quiet --force origin "$branch"
        echo "Updated pull request $number."
      fi
    fi
  done 3< "$work/open"
}

"$1"
