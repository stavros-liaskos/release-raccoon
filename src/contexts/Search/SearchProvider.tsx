'use client';
import { useUser } from '@auth0/nextjs-auth0';
import { useRouter } from 'next/navigation';
import { FC, ReactNode, useCallback, useEffect, useRef, useState } from 'react';

import { Paths } from '@/types/endpoints';
import { components } from '@/types/schema';

import { SearchContext } from './SearchContext';

const SEARCH_DELAY_MS = 300;

interface ChildrenProps {
  children: ReactNode;
}

const SearchProvider: FC<ChildrenProps> = ({ children }) => {
  const [results, setResults] = useState<components['schemas']['SearchResultArtistDto'][] | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  const router = useRouter();
  const { user } = useUser();

  const cancelSearch = useCallback(() => {
    clearTimeout(timer.current);
    request.current?.abort();
  }, []);

  useEffect(() => cancelSearch, [cancelSearch]);

  const handleSearch = useCallback(
    (input: string, { debounce = false } = {}) => {
      cancelSearch();
      setInputValue(input);
      setResults(null);
      setLoading(false);
      const pattern = input.trim();
      if (!pattern) return;

      const search = async () => {
        if (!user?.email) {
          router.push('/');
          return;
        }

        const controller = new AbortController();
        request.current = controller;
        const { signal } = controller;
        setLoading(true);
        try {
          const response = await fetch(`${Paths.Search}?${new URLSearchParams({ pattern })}`, { signal });
          const result = await response.json();
          if (!signal.aborted) setResults(result.artists);
        } catch (error) {
          if (!signal.aborted) console.error(error);
        } finally {
          if (!signal.aborted) {
            request.current = null;
            setLoading(false);
          }
        }
      };

      if (debounce) timer.current = setTimeout(search, SEARCH_DELAY_MS);
      else void search();
    },
    [cancelSearch, router, user?.email],
  );

  const closeSearchResults = useCallback(() => handleSearch(''), [handleSearch]);

  return (
    <SearchContext
      value={{
        results,
        inputValue,
        loading,
        handleSearch,
        closeSearchResults,
      }}
    >
      {children}
    </SearchContext>
  );
};

export default SearchProvider;
