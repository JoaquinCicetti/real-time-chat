import { useCallback, useContext } from 'react';
import { THEME_KEY, ThemeContext, Themes } from '../contexts/theme';

function useTheme() {
    const { theme, setTheme } = useContext(ThemeContext);

    const toggleTheme = useCallback(() => {
        const newTheme = theme === Themes.light ? Themes.dark : Themes.light;
        setTheme(newTheme);
        localStorage.setItem(THEME_KEY, newTheme);
    }, [theme, setTheme]);

    return { theme, toggleTheme, Themes };
}

export default useTheme;
