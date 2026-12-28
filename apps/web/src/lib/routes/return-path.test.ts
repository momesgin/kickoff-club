import { beforeEach, describe, expect, it } from 'vitest';

import { isReturnPath, readReturnPath, rememberReturnPath } from './return-path.ts';

beforeEach(() => {
  window.sessionStorage.clear();
});

describe('isReturnPath', () => {
  it('takes the app’s own pages, with their query', () => {
    expect(isReturnPath('/leagues/abc/table')).toBe(true);
    expect(isReturnPath('/results/15?league=abc')).toBe(true);
  });

  it('skips the profile pages, so their own back links don’t become the way back', () => {
    expect(isReturnPath('/profile')).toBe(false);
    expect(isReturnPath('/profile/apps')).toBe(false);
    expect(isReturnPath('/profile?tab=1')).toBe(false);
    expect(isReturnPath('/profiles')).toBe(true);
  });

  it('skips the privacy policy and the terms, which Profile links to', () => {
    expect(isReturnPath('/privacy')).toBe(false);
    expect(isReturnPath('/terms')).toBe(false);
  });

  it('skips anything that could lead to another site', () => {
    expect(isReturnPath('//evil.example')).toBe(false);
    expect(isReturnPath('/\\evil.example')).toBe(false);
    expect(isReturnPath('https://evil.example')).toBe(false);
  });
});

describe('remembering the page to go back to', () => {
  it('gives back the last page outside Profile', () => {
    rememberReturnPath(window.sessionStorage, '/leagues/abc/table');
    rememberReturnPath(window.sessionStorage, '/profile');
    rememberReturnPath(window.sessionStorage, '/profile/apps');

    expect(readReturnPath(window.sessionStorage)).toBe('/leagues/abc/table');
  });

  it('has none in a new tab', () => {
    expect(readReturnPath(window.sessionStorage)).toBeNull();
  });

  it('ignores a stored value that isn’t one of the app’s pages', () => {
    window.sessionStorage.setItem('kickoff.returnPath', '//evil.example');

    expect(readReturnPath(window.sessionStorage)).toBeNull();
  });
});
