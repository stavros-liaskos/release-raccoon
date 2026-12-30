import React, { createContext, useContext } from 'react';

import { components } from '@/types/schema';

interface SearchContextType {
  results: components['schemas']['SearchResultArtistDto'][] | null;
  inputValue: string;
  loading: boolean;
  handleSearch: (input: string, options?: { debounce: boolean }) => void;
  closeSearchResults: () => void;
}

export const SearchContext: React.Context<SearchContextType> = createContext<SearchContextType>(
  undefined as unknown as SearchContextType,
);
SearchContext.displayName = 'SearchContext';

export function useSearchContext() {
  return useContext(SearchContext);
}
