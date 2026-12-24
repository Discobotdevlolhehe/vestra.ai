# Contributing

Thanks for your interest in improving Vestra.ai. Contributions should be focused,
reviewable, and honest about which milestone and acceptance criteria they
change.

## Main-only workflow

1. Read the root [README](../README.md), [architecture](./architecture.md), and
   [milestone status](./verification.md).
2. For substantial behavior or UX changes, open an issue or discuss the design
   with the maintainer first.
3. Make the smallest coherent change. Preserve existing TypeScript, Vue, API,
   and Prisma patterns. Never commit secrets, personal data, generated build
   output, or local environment files.
4. Run relevant checks from the root:

   ```powershell
   npm run build
   npm test
   npm run db:generate
   ```

   Database changes should include the Prisma schema and its generated
   migration; validate them against a disposable local database. Do not claim a
   migration or acceptance check passed unless it was run.
5. Update user-facing docs and `milestones.txt` if the behavior or milestone
   status changed.
6. Maintainers review and commit approved changes directly to `main`. This
   repository does not use feature branches or pull requests. Contributors
   without direct write access should open an issue and coordinate with the
   maintainer; do not push directly to `main`.

## Reporting issues

Include the steps to reproduce, expected behavior, actual behavior, and relevant
non-sensitive logs or screenshots. Never include passwords, tokens, API keys,
private wardrobe data, or production database contents.

## Project status and license

The project is licensed under the [MIT License](../LICENSE). GitHub currently
has no configured CI workflow or branch protection. The main-only workflow is
the maintainer's process, not an automated repository rule.
