import { AnimatedList, ChatInput } from '../components';
import { useMessages, useTypingPeers } from '../hooks';
import './styles.scss';

function typingLine(peers: string[]): string {
    if (peers.length === 0) {
        return '';
    }
    const verb = peers.length === 1 ? 'is' : 'are';
    return `${peers.join(', ')} ${verb} typing…`;
}

function Chat() {
    const { push, messages, name, deleteMessage, store } = useMessages();
    const typingPeers = useTypingPeers(store, messages);

    return (
        <div className="chat">
            <div className="intro">
                <p>
                    Hi! <span className="name">{name}</span>
                </p>
                <p>You don't need to refresh to see the changes...</p>
                <p>(open it in two windows) 👀</p>
            </div>
            <AnimatedList name={name} deleteMessage={deleteMessage} messages={messages} />
            <p className="typing" aria-live="polite">
                {typingLine(typingPeers)}
            </p>
            <ChatInput push={push} onTyping={() => store.announceTyping(name)} />
        </div>
    );
}

export default Chat;
