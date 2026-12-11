import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import MorphingIcon from '../MorphingIcon/MorphingIcon';
import './ChatInput.scss';

interface Props {
    push: (message: string) => void;
    onTyping: () => void;
}

const MAX_MESSAGE_LENGTH = 500;
const TYPING_SIGNAL_EVERY_MS = 1000;

function ChatInput({ push, onTyping }: Props) {
    const [message, setMessage] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const lastTypingSignal = useRef(0);
    const hasText = message.trim().length > 0;

    const signalTyping = () => {
        const now = Date.now();
        const isTooSoon = now - lastTypingSignal.current < TYPING_SIGNAL_EVERY_MS;
        if (isTooSoon) {
            return;
        }
        lastTypingSignal.current = now;
        onTyping();
    };

    const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
        setMessage(event.target.value);
        signalTyping();
    };

    const send = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (hasText) {
            push(message);
            setMessage('');
        }
        input.current?.focus();
    };

    return (
        <form className="chatInput" onSubmit={send}>
            <input
                aria-label="Message"
                placeholder="\name [your name]"
                value={message}
                maxLength={MAX_MESSAGE_LENGTH}
                onChange={onInputChange}
                ref={input}
                autoFocus
            />
            <button type="submit" title="Send" className="sendButton">
                <MorphingIcon icon={hasText ? 'send' : 'chat'} />
            </button>
        </form>
    );
}

export default ChatInput;
