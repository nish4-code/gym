import { useEffect, useState } from 'react';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '@/hooks/use-debounce';

export function useMemberLookup(endpoint, query, { minLength = 2, delay = SEARCH_DEBOUNCE_MS } = {}) {
    const debounced = useDebouncedValue(query, delay);
    const [state, setState] = useState({ query: '', results: [], loading: false, error: '' });
    const [refreshKey, setRefreshKey] = useState(0);

    const term = (debounced ?? '').trim();
    const pending = (query ?? '').trim() !== term;

    useEffect(() => {
        if (term.length < minLength) {
            setState({ query: term, results: [], loading: false, error: '' });
            return;
        }

        const controller = new AbortController();
        setState((current) => ({ ...current, loading: true, error: '' }));

        fetch(`${endpoint}?q=${encodeURIComponent(term)}`, {
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            credentials: 'same-origin',
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) {
                    throw new Error(String(response.status));
                }

                return response.json();
            })
            .then((data) => {
                setState({ query: term, results: data.results ?? [], loading: false, error: '' });
            })
            .catch((error) => {
                if (error.name === 'AbortError') {
                    return;
                }

                setState({ query: term, results: [], loading: false, error: 'No se pudo completar la búsqueda.' });
            });

        return () => controller.abort();
    }, [endpoint, term, minLength, refreshKey]);

    return {
        ...state,
        pending: pending && (query ?? '').trim().length >= minLength,
        isStale: state.query !== (query ?? '').trim(),
        refresh: () => setRefreshKey((current) => current + 1),
    };
}
