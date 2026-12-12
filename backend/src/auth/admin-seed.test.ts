import { describe, expect, it } from 'vitest';
import { readAdminSettings } from './admin-seed.js';

describe('readAdminSettings', () => {
  it('treats a blank setting as missing', () => {
    const env = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: '', ADMIN_NAME: '   ' };

    expect(() => readAdminSettings(env)).toThrow('Missing admin settings: ADMIN_PASSWORD, ADMIN_NAME');
  });
});
