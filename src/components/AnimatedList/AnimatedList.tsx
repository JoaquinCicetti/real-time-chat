import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { formatTime, isImageUrl } from '../../chat/commands';
import { Message } from '../../data/messageStore';
import './AnimatedList.scss';

interface Props {
    name: string;
    messages: Message[];
    deleteMessage: (id: string) => void;
}

const HIDDEN = { opacity: 0, height: 0 };
const SHOWN = { opacity: 1, height: 'auto' };

function AnimatedList({ name, messages, deleteMessage }: Props) {
    const [selected, setSelected] = useState<string | null>(null);
    const previousCount = useRef(0);
    const end = useRef<HTMLSpanElement>(null);

    const onSelectMessage = (id: string) => {
        if (selected === id) {
            setSelected(null);
            deleteMessage(id);
            return;
        }
        setSelected(id);
    };

    useEffect(() => {
        const hasNewMessage = messages.length > previousCount.current;
        if (hasNewMessage) {
            end.current?.scrollIntoView({ behavior: 'smooth' });
        }
        previousCount.current = messages.length;
    }, [messages]);

    return (
        <ul className="list" aria-live="polite">
            <AnimatePresence initial={false}>
                {messages.map(({ id, body, date, user }) => {
                    const isImage = isImageUrl(body);
                    const isSelected = selected === id;
                    const isOwn = name === user;
                    const classes = ['message', isSelected ? 'selected' : '', isOwn ? 'own' : ''];
                    const hint = isSelected ? 'Press again to delete' : 'Press to select';

                    return (
                        <motion.li
                            key={id}
                            className={classes.join(' ')}
                            initial={HIDDEN}
                            animate={SHOWN}
                            exit={HIDDEN}
                        >
                            <button
                                type="button"
                                className="content"
                                title={hint}
                                onClick={() => onSelectMessage(id)}
                            >
                                <span className="header">
                                    <span className="user">{user}</span>
                                    <span className="date">{formatTime(date)} Hs.</span>
                                </span>
                                {isImage ? (
                                    <img
                                        src={body.trim()}
                                        alt={`Sent by ${user}`}
                                        className="isAnImage"
                                    />
                                ) : (
                                    <span className="body">{body}</span>
                                )}
                            </button>
                        </motion.li>
                    );
                })}
            </AnimatePresence>
            <span className="dummy" ref={end} />
        </ul>
    );
}

export default AnimatedList;
