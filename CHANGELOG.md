# Changelog

All notable changes to `wyrtloom-dashboard-web` are documented here. This project
adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- *Look on the web* on the Skills page: search for skills and take them in. A skill shows where it came from.
- A card whose agent asks for a skill lets you find one, accept it and go on with it.
- The Skills page shows what a check found in a version, marks what is in use without your yes, and runs the test of the check.
- The cards of a skill say whether it was picked by a plugin, chosen by a person or found by the agent.
- A skill shows how cards went with it. A card can be set to run without skills; left open, its agent may look for one.
- A Skills page: take in, write, read, compare, accept and refuse skills, and go back to an earlier version. Cards have a choice of skills.
- Settings scroll to a question, an error or what was saved, which could be out of sight.
- *Find a model* searches all providers, with prices. Several providers of one model can be picked in order, with monthly limits.
- Each model reply shows its provider.
- Adding a project shows what each plugin could do with the folder, and what it would change, before you choose.
- Merged work in a plain folder is shown and taken over from the Projects page.
- A project that is switched off shows the reason, with *Try again*.
- Settings look up the models at an address and add them for cards.
- A card's provider can be chosen on the board and in its details.
- What plugins say about finished work is shown before merging.
- Settings show what each plugin publishes and listens for, what it may do, and plugins that fail.

### Changed

- "Run task" now queues the task for the core's worker instead of waiting for the
  answer. The task drawer follows the run and shows its prompt and result. Needs the
  `wyrtloom-dashboard-api` release that runs under `wyrtloom serve`.

### Fixed

- Long lines in a diff no longer make the task drawer wider than the window.
- The page had no styling under the dev server, because its own security policy blocked it.
- A browser registered with an earlier server setup was told its session had expired and could
  not register again. Sign-in now says what is wrong and offers to register the browser again.
  A wrong password is no longer called an expired session either.

### Added

- **Settings**, in place of the Plugins page: forms made from what Wyrtloom and its plugins say about their settings. Admins can change them
  and turn plugins on and off. Config is now called Config file.
- Projects can be prepared for checks.
- The check of an agent's work, above its changes: verdict, numbers, and what was found. Merging takes a second click if it
  failed, was not checked or may do harm.
- A card whose run has ended can be continued, with optional guidance.
- A card shows the tools an agent used in each step, while it runs. A running card can be stopped.
- A card shows what the model replied to each call, for Operators. The last reply is open if the card is
  blocked.
- A Projects page for Admins: turn projects on, and add, edit and remove them.
- Project files: choose a project and the files a card may change, look over the diff, and merge it, send
  it back or discard it. Cards show which card they wait for when both need the same files.
- Split cards: when an agent proposes to split its card, the drawer shows every part in full to
  approve. Cards link to their parent, parts and dependencies, and show what they wait for.
- "Run when its dependencies are done" for cards that depend on unfinished ones, and a button to
  cancel a run that has not started or a card that waits for its parts.
- Answer a blocked agent from the task drawer: send guidance, retry, skip or stop. Cards of
  waiting tasks are marked "needs an answer".
- The Audit view shows the **audit anchor** status (`anchor_verified` from
  `GET /api/audit`) beside the hash-chain status. A failed anchor is shown as a
  failure even when the chain verifies, which is the dropped-entries case. An API
  server that predates anchoring omits the field; that is shown as "not reported
  by this server", never as verified.

### Security

- Dependency update to clear `npm audit` findings (was 22: 8 high, 14 moderate).
  - `react-router-dom` floor raised to `^7.18.5` (resolves `react-router` 7.18.5),
    fixing the one runtime-shipped advisory set (open redirect via backslash in
    `<Link>`/`useNavigate`, plus SSR/RSC-only issues). `npm audit --omit=dev` is now clean.
  - `vite` → `^8.1.7` and `vitest` → `^4.1.12`; lockfile regenerated, which also
    picks up patched transitive `postcss`, `nanoid`, `zod`, `browserslist`,
    `brace-expansion` and `source-map-js`.
  - **Known residual:** 9 moderate findings from one advisory, `minimatch`
    GHSA-g3hv-75wg-m249 (glob ReDoS), inside the ESLint toolchain. The patch is
    only in `minimatch` 11, but ESLint 10.14 (latest) requires `^10`, and npm's
    suggested "fix" is a breaking downgrade to ESLint 9. It is dev-only (linting
    our own source) and never ships in the bundle; revisit when ESLint moves to
    `minimatch` 11.
- Note: the lockfile was regenerated with npm 11 because npm 10.9.7 crashes
  (`Cannot read properties of null (reading 'edgesOut')`) resolving the vitest
  peer set.

## [0.1.0] - 2026-06-14

### Added

- Initial React + Vite + TypeScript (strict) SPA for the Wyrtloom dashboard,
  consuming the `wyrtloom-dashboard-api` JSON API.
- **Auth**: in-memory session model — `POST /api/login` bearer token held in
  React context only (never `localStorage`/`sessionStorage`/cookies), sent as
  `Authorization: Bearer`; `POST /api/logout` revokes and drops it. No client
  secret or API key in the browser; no request signing.
- **Views**: Login, Board (7 columns, task cards, detail drawer with history,
  create/transition/claim/block actions gated on the Operator role), Plugins
  table, Config (security summary + editable TOML with client-side validation),
  Logs, and Audit (with `chain_verified` status).
- Central `api/client.ts` fetch wrapper injecting the bearer token and centrally
  handling `401` (force re-login) and `403` (not authorized) responses.
- All server-provided strings rendered as inert text; no `dangerouslySetInnerHTML`.
- Configurable API base via `VITE_API_BASE` (default `/api`, same-origin) and a
  dev-only `/api` proxy via `VITE_DEV_API_TARGET`.
- `README.md` (security model + deployment requirements), `LICENSE` (Apache-2.0),
  and this changelog.
