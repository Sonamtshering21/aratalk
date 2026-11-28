<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Git rules (from the project owner)

- Never run `git commit`, `git push`, `git merge`, `git rebase` or any command that changes git history. The owner commits and pushes manually.
- When a piece of work is finished and tested, say **"Ready to commit"** and suggest a short, clear commit message (one line, present tense, e.g. "Redesign feed layout and typography").
- Never add "Co-Authored-By: Claude", "Generated with Claude Code" or any AI attribution to commit messages, code comments, README or anywhere else.
- Never commit or print `.env` or any secrets.

## Working rules

- Keep the existing `app/` structure (no `src/` folder).
- Before database migrations on Windows, stop the dev server first (Prisma file lock).
- Run `npm run build` and `npm run lint` before saying work is ready.