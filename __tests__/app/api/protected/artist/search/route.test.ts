/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';

import { GET } from '@/app/api/protected/artist/search/route';
import readableStreamToString from '@/utils/readableStreamToString';

describe('/artist/search API', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns 500 when the upstream request fails', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValueOnce(new Error('Search unavailable'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const req = new NextRequest('https://localhost:3000/api/artist/search?pattern=JohnCage');
    const res = await GET(req);

    const body = await readableStreamToString(res.body);

    expect(res.status).toBe(500);
    expect(body.message).toBe('Internal Server Error');
  });

  it('returns the upstream artist search results', async () => {
    const data = { artists: [{ name: 'John Cage' }] };
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(Response.json(data));
    const res = await GET(new NextRequest('https://localhost:3000/api/artist/search?pattern=JohnCage'));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(data);
  });

  it('aborts the upstream fetch when the client cancels the search', async () => {
    const controller = new AbortController();
    const req = new NextRequest('https://localhost:3000/api/artist/search?pattern=John', {
      signal: controller.signal,
    });
    const logError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const upstream = jest.spyOn(global, 'fetch').mockImplementationOnce(async (_, options) => {
      await Promise.resolve();
      options?.signal?.throwIfAborted();
      return Response.json({ artists: [] });
    });

    const pending = GET(req);
    controller.abort();
    const res = await pending;

    expect(upstream.mock.calls[0][1]?.signal).toBe(req.signal);
    expect(res.status).toBe(499);
    expect(logError).not.toHaveBeenCalled();
  });
});
