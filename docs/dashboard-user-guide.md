# Dashboard user guide

This guide is for **end users** of the Wyrtloom web dashboard
(`wyrtloom-dashboard-web`) — the React single-page app that talks to the
`wyrtloom-dashboard-api` service. It walks through first-run enrollment, login,
each view, the role model, and how authentication errors are handled.

For standing the dashboard up, see [deployment.md](https://github.com/codepilots/wyrtloom-dashboard-api/blob/main/docs/deployment.md). For the
ecosystem overview, see [getting-started.md](https://github.com/codepilots/wyrtloom/blob/main/docs/getting-started.md).

## First run: client enrollment

Before the app can talk to the API at all, this browser must enroll itself as a
signing client. This happens **once per device**.

On first run you will see an **Enroll** screen. Your operator will give you a
**single-use bootstrap key** (issued out-of-band; see [deployment.md](https://github.com/codepilots/wyrtloom-dashboard-api/blob/main/docs/deployment.md)).
Paste it in. The app then:

- generates a **non-extractable** WebCrypto ECDSA P-256 keypair and stores it in
  the browser's IndexedDB (the private key can never be read back, even by a
  script);
- `POST`s its public key plus your bootstrap key to `/api/enroll`;
- receives a `client_id` and uses the keypair to **sign every later request**.

The bootstrap key is used once and is never persisted by the app. After
enrollment the Enroll screen does not appear again on this device. If you switch
devices or clear browser storage, you will need a fresh bootstrap key from your
operator.

## Login

After enrollment, sign in with your **username and password** (`POST /api/login`).
On success the API returns a short-lived bearer **session token** (default TTL
30 minutes), which the app holds **in memory only** — it is never written to
`localStorage`, `sessionStorage`, or cookies, so it does not survive a page
reload. Reloading the page means logging in again.

`POST /api/logout` revokes the token server-side and drops it locally.

## The role model

Access is governed by three **non-hierarchical** roles. Holding a higher role
does **not** imply the lower ones — each is granted explicitly. (A provisioned
admin is given all three.)

| Role | Can do |
|------|--------|
| **Viewer** | Read the board and individual tasks; view plugins; log out. |
| **Operator** | Everything a Viewer can, **plus** create / transition / claim / block tasks. |
| **Admin** | View and edit config; view logs; view the audit chain. |

The top navigation only exposes the views your role can use, and write actions
are hidden when you lack the Operator role. These UI affordances are **advisory**
only — the API independently re-fetches your current roles and enforces RBAC on
**every** request, so changing a role or disabling an account takes effect on the
very next request regardless of an outstanding token.

## The Board

The Board is the heart of the dashboard: the seven Kanban columns, in order:

```
Backlog → Todo → Ready → Running → Blocked → Done → Archived
```

Task cards show the title, the actor, a dependency count, and any block reason.
A detail drawer shows the task's full **history** (every state change with actor
and timestamp).

Operators can act on tasks:

- **Create** a new task (with optional dependencies on other tasks).
- **Transition** a task to a new state (only legal transitions are accepted; an
  illegal one is rejected).
- **Claim** a task — a task in `Running` is claimed by exactly one worker; a
  second claim fails.
- **Block** a task — blocking requires a reason.
- **Run** a task — it is queued, and the drawer follows it until the result appears.
- **Answer** a blocked agent — its card says "needs an answer". Open the task and choose:
  - **Send guidance**: the agent continues with your text.
  - **Retry**: the agent tries again with nothing added.
  - **Skip**: the task is marked Done, so tasks that depend on it can start.
  - **Stop**: the task stays Blocked and the question is closed.

  A run gets three tries in all; after that, only Skip and Stop are offered. **Run task** starts
  over from scratch. Never put passwords or keys in an answer: it goes to the LLM provider and
  stays in the task history.

- **Merge** an agent's changes to a project, send them back, or discard them. If checks are on, the result is shown above the changes:
  - **Good**: the tests pass, run the changed lines, and notice planted faults.
  - **Weak**: the tests pass, but miss something.
  - **Failing**: a test fails, or one that passed before is gone.
  - **Not checked**: nothing could be measured. This is not a pass.

  Open each line for details. "Could do harm" is a second model's view of code that no test runs. Merging takes a second
  click if that is shown, or if the result is Failing or Not checked. See
  [checks.md](https://github.com/codepilots/wyrtloom/blob/main/docs/checks.md).

Viewers see the board read-only; write affordances are hidden, and any server
`403` is surfaced clearly.

## Projects (Admin)

To **add** one, enter a folder on the computer that Wyrtloom runs on and press *Look at it*. Each plugin that is on says what it could do, and the best fit is selected:

- **Git** for code. A folder without Git can be made a repository; the page lists what would be left out, such as `.env`.
- **Plain folders** for notes and documents. Turn the plugin on in Settings first, and name the folders it may use.

Check the numbers of files shown: what is not left out can be sent to the model's provider.

- **Take over** copies merged work into a plain folder, after showing the changes. Files you changed since are left alone and named. With Git you take the work from `wyrtloom/main` yourself.
- **A project that cannot be used** is marked as off with the reason. Press *Try again* once it is fixed.

## Config file (Admin)

For what the Settings page does not cover. The Config view shows a structured, read-only summary of the security policy
(`file_read_prefixes`, `file_write_prefixes`, `network_allowlist`, `allow_shell`,
`allow_git`, `allow_sandboxed_run`) plus an editable **raw-TOML** form, backed by `GET`/`PUT /api/config`.
The form has client-side sanity checks, but the **server re-parses and validates
authoritatively** before saving — an invalid config is rejected with a generic
error (internal detail is logged server-side, never echoed). See
[configuration.md](https://github.com/codepilots/wyrtloom-config/blob/main/docs/configuration.md) for the schema and validation rules.

## Settings

All settings of Wyrtloom and its plugins, with what each one does. Everyone can look; **Admins** can change them.

- **Saving** affects only that group. If it gives a plugin new permissions or is risky, the page lists what it will do and asks first.
- **Plugins** can be turned on and off. *About this plugin* says what it may do, and why it cannot be changed here if so.
- **Changes apply after a restart** of Wyrtloom. A notice stays until then.
- **Models for cards:** choose *Find a model*, search by name, and tick a provider. Tick another one of the same model, and cards go on there when the first is used up. Each that costs money then needs a monthly limit. For a provider that
  is not in use yet, enter its address.
- Keys are not shown or entered here, only whether they are set.

To use checks: turn them on here, restart, then press **Prepare checks** for each Python project on the Projects page.

## Logs (Admin)

The Logs view shows the call-logger entries — every LLM call recorded with its
provider, model, token counts, cost, task, outcome, and timestamp — as a table.
If the API was started without a `--logger-db`, this list is empty.

## Audit (Admin)

The Audit view shows the tamper-evident audit entries plus a **`chain_verified`**
status returned by the API's `verify_chain`. A verified chain means the audit log
has not been tampered with in place since it was written. Every authenticated
request and security decision is stamped into this chain.

Next to it is the **audit anchor** status, from the API's `anchor_verified`. The
chain check alone cannot tell if the newest entries were dropped, because a
shortened chain still verifies; the anchor is a signed record of how long the log
should be, kept outside it.

- **in step** — the anchor is present, genuine, and matches the log.
- **CHECK FAILED** — the anchor is missing or altered, the server could not read
  it, or it has fallen behind the log. Treat this as needing investigation even
  when the hash-chain shows verified.
- **not reported by this server** — the API server predates audit anchoring. This
  is not a pass: truncation is simply not being checked.

## Authentication errors

Two HTTP statuses are handled globally by the app:

- **`401` (session expired / not authenticated)** — the in-memory token is
  dropped and you are routed back to **Login** with a notice. Sign in again.
- **`403` (not authorized)** — your roles do not permit this action. An inline
  "not authorized" message is shown; the rest of the app keeps working. Ask your
  operator if you believe you should have access (roles can be changed
  server-side and take effect on your next request).
