// Typed endpoint wrappers over the central `request` client. Each takes the
// in-memory bearer token (or null for login) explicitly — there is no ambient
// global token store, keeping the secret confined to React state.

import { request } from './client';
import type {
  Answer,
  AuditResponse,
  BoardResponse,
  ChangesResponse,
  ChosenProject,
  ConfigResponse,
  ExecuteResponse,
  FoundSkill,
  LoginResponse,
  LogsResponse,
  ModelCall,
  ModelsOffered,
  Offer,
  Project,
  ProviderInfo,
  SettingsChange,
  SettingsResponse,
  OnlineSkill,
  SkillChecks,
  SkillSource,
  SkillDetailResponse,
  SkillRunsResponse,
  SkillsResponse,
  TakenOver,
  Task,
  TaskState,
  UsedSkill,
  Values,
  Work,
  WorkspaceResponse,
} from './types';

export function login(
  username: string,
  password: string,
): Promise<LoginResponse> {
  return request<LoginResponse>('/login', null, {
    method: 'POST',
    json: { username, password },
    skipUnauthorizedHandler: true,
  });
}

export function logout(token: string): Promise<void> {
  return request<void>('/logout', token, {
    method: 'POST',
    skipUnauthorizedHandler: true,
  });
}

export function getBoard(
  token: string,
  states?: TaskState[],
): Promise<BoardResponse> {
  return request<BoardResponse>('/board', token, {
    query: { states: states && states.length ? states.join(',') : undefined },
  });
}

export function getTask(token: string, id: string): Promise<Task> {
  return request<Task>(`/tasks/${encodeURIComponent(id)}`, token);
}

export function createTask(
  token: string,
  title: string,
  dependsOn: string[],
  work?: Work,
  provider?: string,
  skills?: string[],
): Promise<{ id: string }> {
  return request<{ id: string }>('/tasks', token, {
    method: 'POST',
    json: { title, depends_on: dependsOn, work, provider, skills },
  });
}

// What cards may run with. The first is the usual one.
export async function getProviders(token: string): Promise<ProviderInfo[]> {
  return (await request<{ providers: ProviderInfo[] }>('/providers', token))
    .providers;
}

// null for the usual one. Not while the card runs.
export function chooseProvider(
  token: string,
  id: string,
  provider: string | null,
): Promise<unknown> {
  return request(`/tasks/${encodeURIComponent(id)}/provider`, token, {
    method: 'PUT',
    json: { provider },
  });
}

export function getSkills(token: string): Promise<SkillsResponse> {
  return request<SkillsResponse>('/skills', token);
}

const skillPath = (name: string, rest = '') => `/skills/${encodeURIComponent(name)}${rest}`;

export function getSkill(token: string, name: string): Promise<SkillDetailResponse> {
  return request<SkillDetailResponse>(skillPath(name), token);
}

// Text by path; null for a file that is not text.
export async function getSkillFiles(token: string, name: string, checksum: string): Promise<Record<string, string | null>> {
  const path = skillPath(name, `/versions/${encodeURIComponent(checksum)}`);
  return (await request<{ files: Record<string, string | null> }>(path, token)).files;
}

export function getSkillRecord(token: string, name: string): Promise<SkillRunsResponse> {
  return request<SkillRunsResponse>(skillPath(name, '/record'), token);
}

// Skills in the folders on the server that the settings name.
export async function findSkills(token: string): Promise<FoundSkill[]> {
  return (await request<{ found: FoundSkill[] }>('/skill-folders/look', token, { method: 'POST' })).found;
}

export function takeInSkill(token: string, path: string): Promise<UsedSkill> {
  return request<UsedSkill>('/skill-folders/take-in', token, { method: 'POST', json: { path } });
}

// An older server has none, and Viewers may not see them.
export async function getSkillSources(token: string): Promise<SkillSource[]> {
  return (await request<{ sources: SkillSource[] }>('/skill-sources', token)).sources;
}

const sourcePath = (source: string, rest: string) => `/skill-sources/${encodeURIComponent(source)}/${rest}`;

// The text may be sent to the source.
export async function searchSkills(token: string, source: string, text: string): Promise<OnlineSkill[]> {
  return (await request<{ found: OnlineSkill[] }>(sourcePath(source, 'search'), token, { method: 'POST', json: { text } })).found;
}

export function downloadSkill(token: string, source: string, id: string): Promise<UsedSkill> {
  return request<UsedSkill>(sourcePath(source, 'take-in'), token, { method: 'POST', json: { id } });
}

export function writeSkill(token: string, text: string): Promise<UsedSkill> {
  return request<UsedSkill>('/skills', token, { method: 'POST', json: { text } });
}

// `confirmed` says that the person has seen the lines to look at.
export function acceptSkill(token: string, name: string, checksum: string, confirmed: boolean): Promise<unknown> {
  return request(skillPath(name, '/accept'), token, { method: 'POST', json: { checksum, confirmed } });
}

export function refuseSkill(token: string, name: string, checksum: string): Promise<unknown> {
  return request(skillPath(name, '/refuse'), token, { method: 'POST', json: { checksum } });
}

export function getSkillChecks(token: string): Promise<SkillChecks> {
  return request<SkillChecks>('/skill-checks', token);
}

// Calls a model for each of the 20 skills in the test.
export function testSkillChecks(token: string): Promise<unknown> {
  return request('/skill-checks/test', token, { method: 'POST' });
}

export function checkSkill(token: string, name: string, checksum: string): Promise<unknown> {
  return request(skillPath(name, '/check'), token, { method: 'POST', json: { checksum } });
}

export function changeSkill(token: string, name: string, json: { on?: boolean; projects?: string[] }): Promise<unknown> {
  return request(skillPath(name), token, { method: 'PATCH', json });
}

// null: nobody has chosen. Not while the card runs.
export function chooseSkills(token: string, id: string, skills: string[] | null): Promise<unknown> {
  return request(`/tasks/${encodeURIComponent(id)}/skills`, token, { method: 'PUT', json: { skills } });
}

// The projects whose files a card may work on. Empty if none are set up.
export async function getProjects(token: string): Promise<string[]> {
  return (await request<{ projects: string[] }>('/projects', token)).projects;
}

// The rest of managing projects is for Admins.
export function getWorkspace(token: string): Promise<WorkspaceResponse> {
  return request<WorkspaceResponse>('/workspace', token);
}

export function enableWorkspace(token: string): Promise<unknown> {
  return request('/workspace/enable', token, { method: 'POST' });
}

export function addProject(token: string, project: Project): Promise<unknown> {
  return request('/projects', token, { method: 'POST', json: project });
}

export function editProject(
  token: string,
  { name, path, base }: Project,
): Promise<unknown> {
  return request(`/projects/${encodeURIComponent(name)}`, token, {
    method: 'PUT',
    json: { path, base },
  });
}

export async function getOffers(token: string, source: string): Promise<Offer[]> {
  const json = { source };
  return (await request<{ offers: Offer[] }>('/workspace/offers', token, { method: 'POST', json })).offers;
}

export function addChosenProject(token: string, json: ChosenProject): Promise<unknown> {
  return request('/projects', token, { method: 'POST', json });
}

export function setProject(token: string, name: string, path: string, settings: Values): Promise<unknown> {
  return request(`/projects/${encodeURIComponent(name)}`, token, {
    method: 'PUT',
    json: { path, settings },
  });
}

// Switch projects on again that can be used now.
export function lookAgain(token: string): Promise<unknown> {
  return request('/workspace/look-again', token, { method: 'POST' });
}

// Merged work that is not in the project's folder yet.
export async function getWaiting(token: string, name: string): Promise<ChangesResponse | null> {
  const path = `/projects/${encodeURIComponent(name)}/waiting`;
  return (await request<{ changes: ChangesResponse | null }>(path, token)).changes;
}

export function takeOver(token: string, name: string, commit: string): Promise<TakenOver> {
  return request(`/projects/${encodeURIComponent(name)}/take-over`, token, {
    method: 'POST',
    json: { commit },
  });
}

export function removeProject(token: string, name: string): Promise<unknown> {
  return request(`/projects/${encodeURIComponent(name)}`, token, {
    method: 'DELETE',
  });
}

export function getChanges(
  token: string,
  id: string,
): Promise<ChangesResponse> {
  return request<ChangesResponse>(
    `/tasks/${encodeURIComponent(id)}/changes`,
    token,
  );
}

// Merge what a card is waiting with. The question id ties this to the changes
// that were shown. `confirmed` says that the person knows what the check found.
export function mergeTask(
  token: string,
  id: string,
  questionId: string,
  confirmed: boolean,
): Promise<unknown> {
  return request(`/tasks/${encodeURIComponent(id)}/merge`, token, {
    method: 'POST',
    json: { question_id: questionId, confirmed },
  });
}

export function transitionTask(
  token: string,
  id: string,
  to: TaskState,
  reason?: string,
): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(
    `/tasks/${encodeURIComponent(id)}/transition`,
    token,
    { method: 'POST', json: { to, reason: reason || null } },
  );
}

export function claimTask(
  token: string,
  id: string,
): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(
    `/tasks/${encodeURIComponent(id)}/claim`,
    token,
    { method: 'POST' },
  );
}

export function blockTask(
  token: string,
  id: string,
  reason: string,
): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(
    `/tasks/${encodeURIComponent(id)}/block`,
    token,
    { method: 'POST', json: { reason } },
  );
}

// Ask the core to run a task. Returns once the request is recorded; it does not
// wait for the run. An omitted prompt defaults to the task's title.
export function executeTask(
  token: string,
  id: string,
  prompt?: string,
  whenReady = false,
): Promise<ExecuteResponse> {
  return request<ExecuteResponse>(
    `/tasks/${encodeURIComponent(id)}/execute`,
    token,
    { method: 'POST', json: { prompt: prompt || null, when_ready: whenReady } },
  );
}

// Let a task whose run has ended go on where it left off, with guidance if any.
export function continueTask(
  token: string,
  id: string,
  text?: string,
): Promise<unknown> {
  return request(`/tasks/${encodeURIComponent(id)}/continue`, token, {
    method: 'POST',
    json: { text: text || null },
  });
}

// Take back a run that has not started, or stop a task that waits for its parts.
export function cancelTask(token: string, id: string): Promise<unknown> {
  return request(`/tasks/${encodeURIComponent(id)}/cancel`, token, {
    method: 'POST',
  });
}

// Answer a blocked agent. The question id makes a late answer fail with 409
// instead of reaching a newer question.
export function answerTask(
  token: string,
  id: string,
  questionId: string,
  answer: Answer,
): Promise<unknown> {
  return request(`/tasks/${encodeURIComponent(id)}/answer`, token, {
    method: 'POST',
    json: { question_id: questionId, ...answer },
  });
}

export function getConfig(token: string): Promise<ConfigResponse> {
  return request<ConfigResponse>('/config', token);
}

export function putConfig(token: string, toml: string): Promise<void> {
  return request<void>('/config', token, {
    method: 'PUT',
    rawBody: toml,
    // The API parses the body as TOML; send it as text.
    contentType: 'text/plain',
  });
}

export function getSettings(token: string): Promise<SettingsResponse> {
  return request<SettingsResponse>('/settings', token);
}

// Takes effect when the host is next started. Returns what was done, in words.
export function changeSettings(
  token: string,
  change: SettingsChange,
): Promise<{ done: string[] }> {
  return request('/settings', token, { method: 'PATCH', json: change });
}

// What each provider has at an address. The server connects to it.
// Without an address, what all providers have that are set up.
export async function findModels(token: string, address?: string): Promise<ModelsOffered[]> {
  const json = { address };
  return (await request<{ offers: ModelsOffered[] }>('/providers/offers', token, { method: 'POST', json })).offers;
}

// Fetch what checking a project needs. May take minutes.
export function prepareProject(
  token: string,
  name: string,
): Promise<{ result: string }> {
  return request(`/projects/${encodeURIComponent(name)}/prepare`, token, {
    method: 'POST',
  });
}

// The calls to the model for one task, oldest first.
export async function getCalls(
  token: string,
  id: string,
): Promise<ModelCall[]> {
  return (
    await request<{ calls: ModelCall[] }>(
      `/tasks/${encodeURIComponent(id)}/calls`,
      token,
    )
  ).calls;
}

export function getLogs(token: string): Promise<LogsResponse> {
  return request<LogsResponse>('/logs', token);
}

export function getAudit(token: string): Promise<AuditResponse> {
  return request<AuditResponse>('/audit', token);
}
