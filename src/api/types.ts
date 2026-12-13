// Shared TypeScript shapes mirroring the wyrtloom-dashboard-api JSON contract.
// Source of truth: wyrtloom-dashboard-api/src/routes.rs and the wyrtloom-core
// kanban / users crates. All strings are server-provided and rendered inert.

export type Role = 'Viewer' | 'Operator' | 'Admin';

export const TASK_STATES = [
  'Backlog',
  'Todo',
  'Ready',
  'Running',
  'Blocked',
  'Done',
  'Archived',
] as const;

export type TaskState = (typeof TASK_STATES)[number];

// BlockedBy is a serde externally-tagged enum: { "Human": "<actor>" } |
// { "Dependency": "<task-uuid>" }.
export type BlockedBy = { Human: string } | { Dependency: string };

export interface BlockReason {
  reason: string;
  blocked_by: BlockedBy;
}

export interface StateChange {
  from: TaskState;
  to: TaskState;
  actor: string;
  at: string; // Timestamp(DateTime<Utc>) serialises to an RFC3339 string.
  reason: string | null;
}

export interface Task {
  id: string;
  title: string;
  state: TaskState;
  actor: string | null;
  depends_on: string[];
  block_reason: BlockReason | null;
  history: StateChange[];
  created_at: string;
  // What the agent was last asked; null when it was given the title.
  prompt: string | null;
  // The agent's answer, once a run has completed.
  result: string | null;
  // Whether a requested run is waiting for the core's worker.
  run_requested: boolean;
  // What a blocked agent is waiting to be told.
  question: Question | null;
  // The card this one was split from.
  parent: string | null;
  // Parts of the current split that are not done; empty when not waiting.
  waiting_for: string[];
  // Whether it is to run as soon as its dependencies are done.
  run_when_ready: boolean;
  // The project files it works on, if any.
  work?: Work | null;
  // Whether it has those files to itself at the moment.
  holds_files?: boolean;
  // The card a queued run waits for, because they need the same files.
  waiting_for_files?: string | null;
  // Whether someone has asked to stop it while it runs.
  stopping?: boolean;
  // Whether its last conversation is kept and it could go on with it now.
  can_continue?: boolean;
  // Which of the providers on offer runs it; null for the usual one. Absent from an
  // older server.
  provider?: string | null;
  // The skills chosen for it; null if nobody has chosen. Absent from an older server.
  skills?: string[] | null;
}

// GET /api/skills. All texts in a skill are someone else's.
export interface SkillsResponse {
  on: boolean; // Whether the server keeps skills at all.
  skills: SkillInfo[];
}

export interface SkillNeed {
  kind: string;
  which: string[];
  stated: boolean; // Whether the skill says so itself.
}

export interface SkillInfo {
  name: string;
  description: string;
  tokens: number;
  needs: SkillNeed[];
  current: string | null; // The version that agents get.
  waiting: string | null; // A newer one that waits for a yes.
  on: boolean;
  projects: string[]; // Empty: all.
  unseen?: boolean; // In use without a person's yes so far. Absent on older servers.
  origin?: SkillOrigin; // Absent if it is not from the web.
}

export type Verdict = 'fine' | 'unsure' | 'harmful';

// What a checker said of a version. The texts are a model's.
export interface SkillReview {
  checker: string;
  model: string;
  at: string;
  report: {
    verdict: Verdict;
    why: string;
    deeds: { what: string; verdict: Verdict; path: string; quote: string }[];
    needs: string[];
  };
}

// Where on the web a skill is from.
export interface SkillOrigin {
  source: string;
  id: string;
  version: string;
  address: string;
}

// GET /api/skill-sources. Where skills can be looked for on the web.
export interface SkillSource {
  name: string;
  title: string;
}

// A skill on the web. All texts in it are a stranger's.
export interface OnlineSkill {
  id: string;
  name: string;
  description: string;
  by: string;
  address: string; // Starts with https://, or is empty.
  about: string;
}

// GET /api/skill-checks. What checks skills, and how it did in its test.
export interface SkillChecks {
  on: boolean;
  checkers: {
    name: string;
    model: string | null;
    test: { at: string; missed: number; false_alarms: number; unanswered: number; passed: boolean } | null;
  }[];
  without_yes: { new: boolean; updates: boolean };
  passed: boolean;
  testing: [number, number] | null; // Done and in all.
  checking: string | null; // The skill that is being checked.
  done: number; // Versions looked at since the server started.
}

export interface SkillVersion {
  checksum: string;
  standing: 'waiting' | 'accepted' | 'refused';
  added: string;
  by: string;
  from: string;
  description: string;
  licence: string | null;
  compatibility: string | null;
  tokens: number;
  files: { path: string; bytes: number }[];
  needs: SkillNeed[];
  signs: { path: string; line: number; what: string }[];
  odd: string[];
  reviews?: SkillReview[]; // Absent on older servers.
}

export interface SkillDetailResponse {
  skill: SkillInfo;
  versions: SkillVersion[]; // Newest first, as is the history.
  history: { at: string; by: string; what: string; version: string | null; before: string | null }[];
}

export interface RunCounts {
  good: number;
  mixed: number;
  bad: number;
  unknown: number;
}

// GET /api/skills/:name/record. How cards went whose agent had the skill.
export interface SkillRunsResponse {
  record: {
    versions: { checksum: string; runs: RunCounts }[];
    passed_over: number; // Agents that were shown it and did not open it.
    without: RunCounts; // Runs without any skill.
  };
  runs: {
    title: string | null;
    judgement: keyof RunCounts;
    run: { card: string; project: string | null; ending: string; at: string; given: UsedSkill[]; picked: boolean; opened: UsedSkill[] };
  }[];
}

export interface FoundSkill {
  path: string;
  name: string;
  description: string;
  held: boolean;
  problem: string | null;
}

export interface UsedSkill {
  name: string;
  checksum: string;
}

// GET /api/providers. The first is the usual one, which has no id.
export interface ProviderInfo {
  id: string | null;
  name: string;
  model: string;
  // Whether it is an agent that can run commands on the server.
  runs_commands: boolean;
  // Whether it has skills of its own, and gets none. Absent on older servers.
  own_skills?: boolean;
}

// GET /api/workspace: the projects, for Admins.
export interface WorkspaceResponse {
  // Whether projects can be prepared for checks. Absent on older servers.
  can_prepare?: boolean;
  // Whether plugins say what they can do with a folder. Absent on older servers.
  offers?: boolean;
  enabled: boolean;
  // Turned on in the config, but not yet by the running server.
  restart_needed: boolean;
  projects: ProjectInfo[];
}

export interface Project {
  name: string;
  path: string;
  base: string;
}

export interface ProjectInfo extends Project {
  active: boolean; // Whether the running server knows it.
  open_cards: number;
  in_use: boolean; // A card has work under way, so it cannot be changed.
  // Absent on older servers, which only know Git.
  workspace?: string | null; // The title of the plugin that looks after it.
  settings?: Values;
  schema?: SettingsSchema | null;
  off?: string | null; // Why it cannot be used.
  waiting?: number; // Files of merged work that are not in the folder yet.
}

// What a plugin could do with a folder. The texts may quote names of files.
export interface Offer {
  plugin: string;
  title: string;
  fit: 'no' | 'possible' | 'best';
  says: string;
  will: string[]; // To be agreed to, word for word.
  settings: Values;
  schema: SettingsSchema;
}

export interface ChosenProject {
  name: string;
  source: string;
  workspace: string;
  settings: Values;
  agreed: string[];
}

export interface TakenOver {
  done: string[];
  left: string[]; // Those that were changed in the folder meanwhile.
}

export interface Work {
  project: string;
  files: string[]; // Files and folders the agent may change.
  reads: string[]; // Files and folders it is only shown.
}

export interface Question {
  id: string;
  reason: string; // The model's own words: untrusted, render as text.
  can_retry: boolean;
  asked_at: string;
  // The split to approve; null for an ordinary question.
  plan?: Plan | null;
  // The skill it asks for. Its words, too. Absent for an ordinary question.
  wish?: { does: string; why: string; search: string } | null;
  // The finished work to look over and merge; null for an ordinary question.
  changes?: {
    commit: string;
    result: string;
    check?: Check | null;
    // What plugins said about it. Absent if none was asked.
    answers?: Answered[];
  } | null;
}

// The texts may quote a project or a model.
export interface Answered {
  listener: string;
  stand: 'pass' | 'concern' | 'object' | 'notmine' | 'missing';
  reason: string;
  advice: string;
  required: boolean;
}

// What a check of an agent's work found. The texts may be a model's or a test's own
// words, with characters that would not be seen already spelt out by the server.
export interface Check {
  commit: string;
  base: string;
  verdict: 'Good' | 'Weak' | 'Failing' | 'NotChecked';
  // Whether it may be merged without a second yes if it could not be checked.
  optional?: boolean;
  reasons: string[];
  measured: Measured | null; // Null if nothing could be measured.
  unmeasured: string[];
  inspected: Inspected[];
  uninspected: Place[];
  uninspected_why: string | null;
  explained: { path: string; line: number; why: string; text: string }[];
  at: string;
}

export interface Place {
  path: string;
  first: number;
  last: number;
}

// A model's judgement of changed code that no test runs.
export interface Inspected {
  place: Place;
  does: string;
  needed: 'yes' | 'no' | 'unclear';
  danger: 'none' | 'possible' | 'clear';
  why: string;
}

export interface Measured {
  tools: string[];
  passed: number;
  failed: { test: string; why: string; before: boolean }[];
  skipped: string[];
  passed_before: number | null;
  lost: string[];
  unsteady: string[];
  new_tests: number;
  new_tests_need_change: number | null;
  unchecked: string[];
  lines: number;
  lines_run: number;
  not_run: Place[];
  branches: string[];
  faults: number;
  caught: number;
  missed: { path: string; line: number; was: string; now: string }[];
  faults_left_out: number;
  coverage: number | null;
  coverage_before: number | null;
  risky: { path: string; line: number; what: string }[];
  warnings: string[];
  seconds: number;
}

// GET /api/tasks/:id/changes. The diff is model output, with characters that
// would not be seen already spelt out by the server.
export interface ChangesResponse {
  commit: string;
  files: string[];
  diff: string;
  truncated: boolean;
}

// The parts are the model's own words, like `reason`.
export interface Plan {
  parts: {
    title: string;
    prompt: string;
    files?: string[];
    reads?: string[];
  }[];
}

// POST /api/tasks/:id/answer. Guidance is the only answer that carries text.
export type Answer =
  | { action: 'guide'; text: string }
  | { action: 'retry' | 'skip' | 'stop' | 'approve' };

// GET /api/board → { columns: { "<State>": Task[] } }
export interface BoardResponse {
  columns: Partial<Record<TaskState, Task[]>>;
}

// POST /api/login → { token, exp_unix }
export interface LoginResponse {
  token: string;
  exp_unix: number;
}

// The base64-decoded session payload embedded in the bearer token. The API
// treats embedded roles as advisory (it re-fetches on every request), so we
// only use them to decide which UI affordances to show — never as a security
// boundary; every write is still gated server-side and 403s are handled.
export interface SessionPayload {
  user_id: string;
  roles: Role[];
  exp_unix: number;
  nonce: string;
}

export interface SecurityView {
  file_read_prefixes: string[];
  file_write_prefixes: string[];
  network_allowlist: string[];
  allow_shell: boolean;
  allow_git: boolean;
  allow_sandboxed_run?: boolean;
}

// GET /api/config → { toml, security }
export interface ConfigResponse {
  toml: string;
  security: SecurityView;
}

export type Values = Record<string, unknown>;

// The part of JSON Schema that describes one setting. `x-secret` names the environment
// variable that holds it; its value is then only whether it is set.
export interface FieldSchema {
  default?: unknown;
  type?: string;
  title?: string;
  description?: string;
  enum?: string[];
  minimum?: number;
  maximum?: number;
  maxLength?: number;
  items?: { type?: string };
  readOnly?: boolean;
  'x-secret'?: string;
}

export interface SettingsSchema {
  title?: string;
  description?: string;
  properties?: Record<string, FieldSchema>;
  'x-order'?: string[];
}

export interface SettingsGroup {
  id: string;
  schema: SettingsSchema;
  values: Values;
}

// A message that the core or a plugin publishes.
export interface TopicInfo {
  topic: string;
  version: string;
  about: string;
  carries: string[];
  // How long it waits for answers. null if it only announces.
  waits_minutes: number | null;
  // Whether silence holds the work, even from a listener that is not required.
  silence_holds: boolean;
}

export type Listening = 'off' | 'on' | 'required';

export interface ListenInfo {
  topic: string;
  version: string;
  about: string;
  // Whether it can hold work back.
  answers: boolean;
  state: Listening;
  // Why it will hear nothing, even if it is on.
  problem: string | null;
}

export interface PluginSettings extends SettingsGroup {
  contract: string;
  version: string;
  enabled: boolean;
  permissions: string[];
  // What goes wrong with it on the running server.
  trouble?: string | null;
  // Missing from a server that is older than this page.
  publishes?: TopicInfo[];
  listens?: ListenInfo[];
  // Why it cannot be turned on or off here.
  locked: string | null;
}

// GET /api/settings
export interface SettingsResponse {
  sections: SettingsGroup[];
  plugins: PluginSettings[];
  // What the core itself publishes. Missing from an older server.
  publishes?: TopicInfo[];
  // Models that cards can choose. Missing from an older server.
  choices?: ModelChoice[];
  restart_needed: boolean;
}

// PATCH /api/settings. `agreed` repeats the questions that were answered with yes.
export interface SettingsChange {
  sections?: Record<string, Values>;
  plugins?: Record<string, { enabled?: boolean; settings?: Values; listens?: Record<string, Listening> }>;
  add_choices?: ModelChoice[];
  drop_choices?: string[];
  agreed?: string[];
}

export interface ModelChoice {
  id: string; // What cards show.
  provider: string;
  address: string;
  model: string;
  context_tokens: number;
  // Most US dollars to spend there in a calendar month.
  limit_usd?: number;
  // Where cards go on, in order, once there is no credit left or the limit is reached.
  then?: Omit<ModelChoice, 'id' | 'then'>[];
}

export interface ModelInfo {
  id: string;
  description: string | null;
  context_tokens: number | null;
  price: Price | null;
  // A subscription pays for it, up to its limits. Absent on older servers.
  in_plan?: boolean;
}

// In US dollars for a million tokens. Longer requests than `more_above` cost more.
export interface Price {
  input: number;
  output: number;
  more_above: number | null;
}

// What one provider has at an address. The texts are from whatever answered there.
export interface ModelsOffered {
  provider: string;
  title: string;
  address: string;
  models: ModelInfo[];
  why: string | null; // Why there are none.
}

// GET /api/tasks/:id/calls: one call to the model.
export interface ModelCall {
  provider: string;
  model: string;
  at: string;
  usage: { input_tokens: number; output_tokens: number };
  outcome: 'Completed' | { Failed: string } | { Partial: string };
  // The model's own words. Absent if it gave no reply, or from before they were kept.
  output?: string;
  // The tools it asked for, if any, and why one did nothing.
  tools?: { tool: string; target: string; error?: string }[];
}

// GET /api/logs → { logs: unknown[] } (logger entry shape is backend-defined).
export interface LogsResponse {
  logs: unknown[];
}

// GET /api/audit → { chain_verified, anchor_verified, entries }
export interface AuditResponse {
  chain_verified: boolean;
  // Whether the server's external audit anchor is present, genuine and in step
  // with the chain (detects dropped entries). Absent from API servers that
  // predate audit anchoring.
  anchor_verified?: boolean;
  entries: unknown[];
}

// POST /api/tasks/:id/execute → 202. The core runs the task later; follow the
// task itself for progress, the result or the reason it was blocked.
export interface ExecuteResponse {
  task_id: string;
  // 'waiting' if it runs once its dependencies are done.
  status: 'queued' | 'waiting';
}
