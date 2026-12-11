import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { useTheme } from '../../hooks';
import Chat from '../../pages/Chat';
import Info from '../../pages/Info';
import MorphingIcon from '../MorphingIcon/MorphingIcon';
import ToggleButton from '../ToggleButton/ToggleButton';
import './App.scss';

function App() {
    const { theme, Themes, toggleTheme } = useTheme();
    const location = useLocation();
    const isOnInfo = location.pathname === '/info';
    const isLight = theme === Themes.light;

    return (
        <div className={isLight ? 'theme-light' : 'theme-dark'}>
            <div className="container">
                <span className="notch" />
                <header className="welcome">
                    <h1 className="title">Real-time chat</h1>
                    <div className="divider">
                        <span className="hr" />
                        <Link
                            className="link"
                            to={isOnInfo ? '/' : '/info'}
                            aria-label={isOnInfo ? 'Back to the chat' : 'About this project'}
                        >
                            <MorphingIcon
                                width={32}
                                height={32}
                                icon={isOnInfo ? 'chat' : 'info'}
                            />
                        </Link>
                    </div>
                </header>
                <main className="routerContainer" key={location.pathname}>
                    <Routes>
                        <Route path="/" element={<Chat />} />
                        <Route path="/info" element={<Info />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </main>
                <footer className="footer">
                    <ToggleButton
                        checked={isLight}
                        toggle={toggleTheme}
                        label="Light theme"
                        checkedIcon="sun"
                        uncheckedIcon="moon"
                        big
                    />
                </footer>
            </div>
        </div>
    );
}

export default App;
