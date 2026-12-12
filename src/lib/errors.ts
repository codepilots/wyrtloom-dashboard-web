import { ApiError } from '../api/client';

// Turn any thrown value into a safe, human-readable string. For 403 we present a
// clear "not authorized" message; 401 is handled globally (re-login) but we
// still give a sensible string if it surfaces.
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.isForbidden) {
      return 'Not authorized (403): your role does not permit this action.';
    }
    if (e.isUnauthorized) {
      return 'Session expired (401): please sign in again.';
    }
    return e.message;
  }
  if (e instanceof DOMException && e.name === 'AbortError') return '';
  if (e instanceof Error) return e.message;
  return 'Unexpected error.';
}

// Whether the server refused this browser's signature, as opposed to the person.
export function isUnknownClient(e: unknown): boolean {
  return e instanceof ApiError && e.isUnauthorized && e.message === 'client auth failed';
}

// Like errorMessage, for signing in: there is no session yet that could expire.
export function loginErrorMessage(e: unknown): string {
  if (isUnknownClient(e)) {
    return (
      'The server does not recognise this browser. Its registration may be from an ' +
      "earlier setup, or this device's clock may be wrong."
    );
  }
  if (e instanceof ApiError && e.isUnauthorized) {
    return e.message === 'invalid credentials' ? 'Wrong username or password.' : e.message;
  }
  return errorMessage(e);
}

export function isForbidden(e: unknown): boolean {
  return e instanceof ApiError && e.isForbidden;
}
