import { createContext, ReactNode, useState } from 'react';

enum Themes {
    dark = 'dark',
    light = 'light',
}

interface ThemeContextValue {
    theme: Themes;
    setTheme: (theme: Themes) => void;
}

const THEME_KEY = 'theme';

function rememberedTheme(): Themes {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === Themes.light ? Themes.light : Themes.dark;
}

const ThemeContext = createContext<ThemeContextValue>({
    theme: Themes.dark,
    setTheme: () => {},
});

function ThemeProvider({ children }: { children: ReactNode }) {
    const [theme, setTheme] = useState(rememberedTheme);

    return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export { THEME_KEY, Themes, ThemeContext, ThemeProvider };
