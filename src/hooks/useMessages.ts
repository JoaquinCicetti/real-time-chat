import { useContext } from 'react';
import { MessageContext } from '../contexts/messages';

function useMessages() {
    const context = useContext(MessageContext);
    if (!context) {
        throw new Error('useMessages needs a MessageProvider above it');
    }
    return context;
}

export default useMessages;
