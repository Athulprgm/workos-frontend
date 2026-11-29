import { createContext, useContext, useEffect, useState } from 'react';

export const THEME_PRESETS = [
    {
        id: 'dodo-light',
        brand: 'Light',
        label: 'Organic Studio Light',
        sublabel: 'Clean canvas, white floating cards & neon lime',
        color: '#d8f95a',
        bg: '#edf0eb',
        cardBg: '#ffffff',
        isDark: false,
    },
    {
        id: 'dodo-dark',
        brand: 'Dark',
        label: 'Bento Dark',
        sublabel: 'Deep matte canvas, dark islands & neon lime',
        color: '#d8f95a',
        bg: '#0c0e13',
        cardBg: '#161922',
        isDark: true,
    },
];

const ThemeContext = createContext({
    theme: 'dodo-light',
    isDark: false,
    setTheme: () => {},
    toggleTheme: () => {},
});

export function ThemeProvider({ children }) {
    const [theme, setThemeState] = useState(() => {
        const saved = localStorage.getItem('workos_theme_preset') || localStorage.getItem('workos_theme');
        if (saved === 'dodo-dark' || saved === 'linear-dark' || saved === 'dark') return 'dodo-dark';
        return 'dodo-light';
    });

    const currentPreset = THEME_PRESETS.find((p) => p.id === theme) || THEME_PRESETS[0];
    const isDark = currentPreset.isDark;

    useEffect(() => {
        const root = document.documentElement;
        root.setAttribute('data-theme', theme);
        root.style.colorScheme = isDark ? 'dark' : 'light';

        if (isDark) {
            root.classList.add('dark');
            root.classList.remove('light');
        } else {
            root.classList.remove('dark');
            root.classList.add('light');
        }

        const themeColorMeta = document.querySelector('meta[name="theme-color"]');
        if (themeColorMeta) {
            themeColorMeta.setAttribute('content', currentPreset.bg || (isDark ? '#14161b' : '#d7dbd4'));
        }

        localStorage.setItem('workos_theme_preset', theme);
        localStorage.setItem('workos_theme', isDark ? 'dark' : 'light');
    }, [theme, isDark, currentPreset]);

    function setTheme(newTheme) {
        if (THEME_PRESETS.some((p) => p.id === newTheme)) {
            setThemeState(newTheme);
        }
    }

    function toggleTheme() {
        setThemeState((prev) => (prev === 'dodo-light' ? 'dodo-dark' : 'dodo-light'));
    }

    return (
        <ThemeContext.Provider value={{ theme, isDark, currentPreset, setTheme, toggleTheme, presets: THEME_PRESETS }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    return useContext(ThemeContext);
}
