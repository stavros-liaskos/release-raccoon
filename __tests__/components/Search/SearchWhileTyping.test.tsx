import { act, fireEvent } from '@testing-library/react';
import React from 'react';

import Search from '@/components/Search/Search';
import { searchI18n } from '@/i18n';
import artistSearch from '@/mocks/fixtures/responses/artist-search.json';
import { mswFollowedArtists } from '@/mocks/mockApi';
import { Paths } from '@/types/endpoints';

import { initServer, renderWithAct } from '../../testUtils/testUtils';

jest.mock('@auth0/nextjs-auth0', () => ({
  useUser: () => ({ user: { email: 'listener@example.test' } }),
}));

describe('Artist search while typing', () => {
  const server = initServer();

  const setup = async () => {
    server.use(mswFollowedArtists.success(2));
    const { container, getByRole } = await renderWithAct(<Search i18n={searchI18n} />);
    jest.useFakeTimers();
    return {
      container,
      getByRole,
      input: getByRole('textbox'),
      searchBtn: getByRole('button'),
      fetch: jest.spyOn(global, 'fetch'),
    };
  };

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('searches once for the latest text after typing pauses', async () => {
    const { container, input, fetch } = await setup();
    fetch.mockResolvedValue(new Response(JSON.stringify(artistSearch)));

    fireEvent.change(input, { target: { value: 'Sam' } });
    jest.advanceTimersByTime(200);
    fireEvent.change(input, { target: { value: 'Sam Gendel' } });
    jest.advanceTimersByTime(200);
    expect(fetch).not.toHaveBeenCalled();

    await act(() => jest.advanceTimersByTimeAsync(100));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe(`${Paths.Search}?pattern=Sam+Gendel`);
    expect(container).toHaveTextContent('Sam Gendel');

    fireEvent.change(input, { target: { value: '' } });
    expect(container).not.toHaveTextContent('Sam Gendel');
    jest.advanceTimersByTime(300);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('submits immediately without repeating the search or showing a late response', async () => {
    const { container, input, searchBtn, fetch } = await setup();
    let finishFirst!: (response: Response) => void;
    fetch
      .mockReturnValueOnce(new Promise(resolve => (finishFirst = resolve)))
      .mockResolvedValueOnce(new Response(JSON.stringify(artistSearch)));

    fireEvent.change(input, { target: { value: 'Old' } });
    fireEvent.click(searchBtn);
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(() => jest.advanceTimersByTimeAsync(300));
    expect(fetch).toHaveBeenCalledTimes(1);
    fireEvent.change(input, { target: { value: 'Sam' } });
    expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(() => jest.advanceTimersByTimeAsync(300));
    expect(fetch).toHaveBeenCalledTimes(2);

    await act(async () => finishFirst(new Response(JSON.stringify({ artists: [] }))));
    expect(container).toHaveTextContent('Sam Gendel');
  });

  it('does not reopen search after the user clicks outside during the delay', async () => {
    const { input, fetch } = await setup();

    fireEvent.change(input, { target: { value: 'Sam' } });
    fireEvent.mouseDown(document.body);
    jest.advanceTimersByTime(300);
    expect(fetch).not.toHaveBeenCalled();
    expect(input).toHaveValue('');
  });

  it('closes the list without submitting the form again', async () => {
    const { container, input, fetch, getByRole } = await setup();
    const onSubmit = jest.fn();
    input.closest('form')!.addEventListener('submit', onSubmit);
    fetch.mockResolvedValue(new Response(JSON.stringify(artistSearch)));

    fireEvent.change(input, { target: { value: 'Sam' } });
    await act(() => jest.advanceTimersByTimeAsync(300));
    expect(container).toHaveTextContent('Sam Gendel');
    const close = getByRole('button', { name: 'Close search results' });
    expect(close).toHaveAttribute('type', 'button');
    fireEvent.click(close);

    expect(onSubmit).not.toHaveBeenCalled();
    expect(container).not.toHaveTextContent('Sam Gendel');
    expect(input).toHaveValue('');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
