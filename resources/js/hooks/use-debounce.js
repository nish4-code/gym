import { useEffect, useRef, useState } from 'react';

export const SEARCH_DEBOUNCE_MS = 700;

export function useDebouncedValue(value, delay = SEARCH_DEBOUNCE_MS) {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(value), delay);

        return () => window.clearTimeout(timer);
    }, [value, delay]);

    return debounced;
}

export function useDebouncedSearch(value, serverValue, onSearch, delay = SEARCH_DEBOUNCE_MS) {
    const debounced = useDebouncedValue(value, delay);
    const callbackRef = useRef(onSearch);

    useEffect(() => {
        callbackRef.current = onSearch;
    }, [onSearch]);

    useEffect(() => {
        if (debounced !== value) {
            return;
        }

        if ((debounced ?? '').trim() === (serverValue ?? '').trim()) {
            return;
        }

        callbackRef.current(debounced);
    }, [debounced]);
}
