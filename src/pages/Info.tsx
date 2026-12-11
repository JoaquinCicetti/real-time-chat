import packageInfo from '../../package.json';
import './styles.scss';

const SHOWN_DEPENDENCIES = ['react', 'react-router', 'motion', 'flubber'] as const;
const SHOWN_TOOLS = ['vite', 'sass', 'typescript'] as const;

function withoutRange(version: string) {
    return version.replace(/^[\^~]/, '');
}

function Info() {
    return (
        <div className="info">
            <div className="about">
                <b className="appName">History</b>
                <hr />
                <p className="story">
                    Built in October 2019 to try Firebase's real-time database: every message was a
                    Firestore document and every open window heard about it. The Firebase project
                    was later shut down, so since 2026 the same chat runs entirely in your browser
                    and syncs between your own tabs.
                </p>
                <b className="appName">Dependencies</b>
                <hr />
                {SHOWN_DEPENDENCIES.map(name => (
                    <p className="version" key={name}>
                        {name}: {withoutRange(packageInfo.dependencies[name])}
                    </p>
                ))}
                {SHOWN_TOOLS.map(name => (
                    <p className="version" key={name}>
                        {name}: {withoutRange(packageInfo.devDependencies[name])}
                    </p>
                ))}
                <hr />
                <a
                    className="repo"
                    href="https://github.com/JoaquinCicetti/real-time-chat"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    <img
                        alt="Source on GitHub"
                        src="/GitHub-Mark-32px.png"
                        width={32}
                        height={32}
                    />
                </a>
            </div>
        </div>
    );
}

export default Info;
