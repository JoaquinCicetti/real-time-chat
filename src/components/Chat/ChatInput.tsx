import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { MAX_MESSAGE_LENGTH } from '../../../shared/protocol';
import MorphingIcon from '../MorphingIcon/MorphingIcon';
import './ChatInput.scss';

interface Props {
    push: (message: string) => void;
}

function ChatInput({ push }: Props) {
    const [message, setMessage] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const hasText = message.trim().length > 0;

    const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
        setMessage(event.target.value);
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
