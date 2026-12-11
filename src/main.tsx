import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './components';
import { MessageProvider } from './contexts/messages';
import { ThemeProvider } from './contexts/theme';
import './index.scss';

const root = document.getElementById('root');
if (!root) {
    throw new Error('The page is missing its #root element');
}

createRoot(root).render(
    <StrictMode>
        <BrowserRouter>
            <ThemeProvider>
                <MessageProvider>
                    <App />
                </MessageProvider>
            </ThemeProvider>
        </BrowserRouter>
    </StrictMode>,
);
