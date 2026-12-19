#!/bin/sh
# Points the `staging` branch at the checked-out commit, which Railway then deploys.
#
# Railway only knows the branch it deploys, always `staging`, so the dev branch's name goes in the
# message of an empty commit on top. vite.config.ts reads it back for the lobby's footer: keep the
# two in step. Your own branch isn't touched. Extra arguments go to git push (--dry-run, say).
set -eu

branch=$(git symbolic-ref --quiet --short HEAD || echo detached)
sha=$(git rev-parse --short=7 HEAD)
commit=$(git commit-tree 'HEAD^{tree}' -p HEAD -m "Deploy $branch ($sha) to staging")

git push --force "$@" origin "$commit:refs/heads/staging"
echo "staging is $branch ($sha)"
