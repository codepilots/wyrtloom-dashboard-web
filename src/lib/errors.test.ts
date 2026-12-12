import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { isUnknownClient, loginErrorMessage } from './errors';

describe('sign-in errors', () => {
  it('does not call a refused sign-in an expired session', () => {
    const wrong = new ApiError(401, 'invalid credentials');
    expect(loginErrorMessage(wrong)).toBe('Wrong username or password.');
    expect(isUnknownClient(wrong)).toBe(false);
  });

  it('recognises a browser the server does not know', () => {
    const unknown = new ApiError(401, 'client auth failed');
    expect(isUnknownClient(unknown)).toBe(true);
    expect(loginErrorMessage(unknown)).toContain('does not recognise this browser');
    expect(isUnknownClient(new ApiError(403, 'client auth failed'))).toBe(false);
  });

  it('leaves other errors as they were', () => {
    expect(loginErrorMessage(new ApiError(500, 'auth task failed'))).toBe('auth task failed');
  });
});
