import { describe, expect, it } from 'vitest';

import { assertDirectConnection, assertPublicKey, readSettings } from './settings.ts';

describe('readSettings', () => {
  it('names every missing setting, and none of the values', () => {
    const source = { BACKUP_BUCKET: 'my-bucket', BACKUP_PUBLIC_KEY: '' };
    expect(() =>
      readSettings(['BACKUP_BUCKET', 'BACKUP_PUBLIC_KEY', 'DATABASE_URL_UNPOOLED'], source),
    ).toThrow('BACKUP_PUBLIC_KEY, DATABASE_URL_UNPOOLED');
    expect(readSettings(['BACKUP_BUCKET'], source)).toEqual({ BACKUP_BUCKET: 'my-bucket' });
  });
});

describe('assertDirectConnection', () => {
  it('refuses the pooled address', () => {
    expect(() => {
      assertDirectConnection('postgresql://u:p@ep-cool-1-pooler.us-west-2.aws.neon.tech/db');
    }).toThrow('pooled address');
    expect(() => {
      assertDirectConnection('postgresql://u:p@ep-cool-1.us-west-2.aws.neon.tech/db');
    }).not.toThrow();
  });

  it('refuses something else without showing it', () => {
    expect(() => {
      assertDirectConnection('secret');
    }).toThrow(/^DATABASE_URL_UNPOOLED is not a connection string\.$/);
  });
});

describe('assertPublicKey', () => {
  it('takes a public key and refuses a private one without showing it', () => {
    expect(() => {
      assertPublicKey('age1ql3z7hjy54pw3hyww5ayyfg7zqgvc7w3j2elw8zmrj2kg5sfn9aqmcac8p');
    }).not.toThrow();
    expect(() => {
      assertPublicKey('AGE-SECRET-KEY-1QQQ');
    }).toThrow(/^(?!.*1QQQ)/);
  });
});
