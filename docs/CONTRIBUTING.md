# Contributing

Thanks for your interest in improving Vestra.ai. Contributions should be focused,
reviewable, and honest about which milestone and acceptance criteria they
change.

## Before opening a pull request

1. Read the root [README](../README.md), [architecture](./architecture.md), and
   [milestone status](./verification.md).
2. Check existing issues and pull requests in the repository once a GitHub
   repository is configured.
3. For substantial behavior or UX changes, open an issue or discuss the design
   with the maintainers first.
4. Create a branch from the repository's default branch, for example:

   ```text
   feat/short-description
   fix/short-description
   docs/short-description
   ```

5. Make the smallest coherent change. Preserve existing TypeScript, Vue, API,
   and Prisma patterns. Never commit secrets, personal data, generated build
   output, or local environment files.
6. Run relevant checks from the root:

   ```powershell
   npm run build
   npm test
   npm run db:generate
   ```

   Database changes should include the Prisma schema and its generated
   migration; validate them against a disposable local database. Do not claim a
   migration or acceptance check passed unless it was run.
7. Update user-facing docs and `milestones.txt` if the behavior or milestone
   status changed.
8. Open a pull request against the default branch. Explain the motivation,
   implementation, related milestone, verification results, migration or
   configuration needs, and known limitations. Include screenshots for
   user-visible web changes when useful.
9. A maintainer reviews the PR and requests changes if needed. **Wait for
   maintainer approval and required checks before merging.** Do not self-merge
   without authorization.

The intended project-owner flow is deliberately simple: contributor opens a
pull request, the owner reviews and approves it, then the owner merges. Do not
merge automatically on pull-request creation.

## Reporting issues

Include the steps to reproduce, expected behavior, actual behavior, and relevant
non-sensitive logs or screenshots. Never include passwords, tokens, API keys,
private wardrobe data, or production database contents.

## Project status and license

There is currently no `LICENSE` file or configured contribution automation.
The project owner must select and add a license before publicly distributing
the source, and configure repository branch protections and required checks
after the project has a GitHub remote. Until then, this guide describes the
proposed review process, not an active GitHub enforcement policy.
