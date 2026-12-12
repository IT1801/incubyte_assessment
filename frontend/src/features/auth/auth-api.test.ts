import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/msw-server';
import { ApiError, register } from './auth-api';

const registration = { name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' };

describe('auth-api register', () => {
  it('rejects with a generic ApiError when the server responds with something other than JSON', async () => {
    server.use(
      http.post('/api/auth/register', () =>
        HttpResponse.text('<html>Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }),
      ),
    );

    const failure = register(registration);

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({
      status: 502,
      message: 'Something went wrong. Please try again.',
      fields: {},
    });
  });
});
