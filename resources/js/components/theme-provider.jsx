import { createContext, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'pulso-theme';
const ThemeContext = createContext(null);

function getSystemTheme() {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
    const [theme, setThemeState] = useState(() => localStorage.getItem(STORAGE_KEY) ?? 'system');
    const [resolvedTheme, setResolvedTheme] = useState('light');

    useEffect(() => {
        const media = window.matchMedia('(prefers-color-scheme: dark)');

        const applyTheme = () => {
            const next = theme === 'system' ? getSystemTheme() : theme;
            const root = document.documentElement;
            root.classList.toggle('dark', next === 'dark');
            root.style.colorScheme = next;
            setResolvedTheme(next);
        };

        applyTheme();
        media.addEventListener('change', applyTheme);

        return () => media.removeEventListener('change', applyTheme);
    }, [theme]);

    const setTheme = (value) => {
        localStorage.setItem(STORAGE_KEY, value);
        setThemeState(value);
    };

    return <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    const context = useContext(ThemeContext);

    if (!context) {
        throw new Error('useTheme debe usarse dentro de ThemeProvider');
    }

    return context;
}
