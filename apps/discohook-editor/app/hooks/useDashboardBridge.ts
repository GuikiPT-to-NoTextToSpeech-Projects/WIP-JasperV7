import { useCallback, useEffect, useRef, useState } from 'react';
import type { BotProfile, EmojiGuildData } from '~/api/EditorAPI';
import type { QueryData } from '~/types/QueryData';

export interface DashboardEditorMode {
    type: 'create' | 'edit';
    messageType?: 'standard' | 'components-v2';
}

export interface DashboardEditorInitMessage {
    type: 'jasper:discohook:init';
    requestId?: string;
    profile?: BotProfile | null;
    mode?: DashboardEditorMode;
    messages?: QueryData['messages'];
    emojis?: EmojiGuildData[];
}

interface DashboardEditorStateRequestMessage {
    type: 'jasper:discohook:request-state';
    requestId?: string;
}

type DashboardEditorIncomingMessage = DashboardEditorInitMessage | DashboardEditorStateRequestMessage;

export interface DashboardEditorStatePayload {
    action: 'send' | 'edit';
    profile: BotProfile | null;
    messages: QueryData['messages'];
}

export type DashboardEditorOutgoingMessage =
    | { type: 'jasper:discohook:ready' }
    | ({ type: 'jasper:discohook:change' | 'jasper:discohook:state' | 'jasper:discohook:submit'; requestId?: string } & DashboardEditorStatePayload);

export function useDashboardBridge(callbacks: { onInit: (msg: DashboardEditorInitMessage) => void; getState: () => DashboardEditorStatePayload }) {
    const [isConnected, setIsConnected] = useState(false);
    const parentOriginRef = useRef<string | null>(null);
    const onInitRef = useRef(callbacks.onInit);
    const getStateRef = useRef(callbacks.getState);

    useEffect(() => {
        onInitRef.current = callbacks.onInit;
        getStateRef.current = callbacks.getState;
    }, [callbacks.onInit, callbacks.getState]);

    const postToDashboard = useCallback((message: DashboardEditorOutgoingMessage) => {
        if (window.parent === window) return false;
        window.parent.postMessage(message, parentOriginRef.current ?? '*');
        return true;
    }, []);

    useEffect(() => {
        if (window.parent === window) return;

        const handleMessage = (event: MessageEvent) => {
            const message = event.data as unknown;
            if (!isDashboardIncomingMessage(message)) return;
            if (parentOriginRef.current && event.origin !== parentOriginRef.current) return;

            parentOriginRef.current = event.origin;
            setIsConnected(true);

            if (message.type === 'jasper:discohook:init') {
                onInitRef.current(message);
                return;
            }

            postToDashboard({
                type: 'jasper:discohook:state',
                requestId: message.requestId,
                ...getStateRef.current()
            });
        };

        window.addEventListener('message', handleMessage);
        const postReady = () => window.parent.postMessage({ type: 'jasper:discohook:ready' } satisfies DashboardEditorOutgoingMessage, '*');
        postReady();
        const readyIntervalId = window.setInterval(() => {
            if (!parentOriginRef.current) postReady();
        }, 1000);

        return () => {
            window.clearInterval(readyIntervalId);
            window.removeEventListener('message', handleMessage);
        };
    }, [postToDashboard]);

    return { isConnected, postToDashboard };
}

function isDashboardIncomingMessage(value: unknown): value is DashboardEditorIncomingMessage {
    if (!value || typeof value !== 'object') return false;
    const type = (value as { type?: unknown }).type;
    return type === 'jasper:discohook:init' || type === 'jasper:discohook:request-state';
}
