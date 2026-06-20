'use client';

import { Loader2, RefreshCw } from 'lucide-react';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
	discohookMessagesToSupportTagMessageData,
	discohookMessageType,
	supportTagMessageDataToDiscohookMessages,
	type DiscohookQueryMessage
} from '@/lib/discohookSupportTags';
import type { SupportTagMessageData } from '@/lib/types';

interface DiscohookTagEditorFrameProps {
	editorKey: string;
	tagName: string;
	botProfile: DiscohookBotProfile | null;
	initialMessageData: SupportTagMessageData | null;
	frameClassName?: string;
	onMessageDataChange: (messageData: SupportTagMessageData) => void;
	onSubmitMessageData: (messageData: SupportTagMessageData) => void;
}

interface DiscohookBotProfile {
	username: string;
	avatarUrl: string | null;
}

export interface DiscohookTagEditorFrameHandle {
	requestMessageData: () => Promise<SupportTagMessageData>;
}

type BridgeMessage =
	| { type: 'jasper:discohook:ready' }
	| {
		type: 'jasper:discohook:change' | 'jasper:discohook:state' | 'jasper:discohook:submit';
		requestId?: string;
		messages?: DiscohookQueryMessage[];
	};

interface PendingStateRequest {
	resolve: (messageData: SupportTagMessageData) => void;
	reject: (error: Error) => void;
	timeoutId: number;
}

const editorUrl = process.env.NEXT_PUBLIC_DISCOHOOK_EDITOR_URL ?? 'http://localhost:5173';

export const DiscohookTagEditorFrame = forwardRef<DiscohookTagEditorFrameHandle, DiscohookTagEditorFrameProps>(function DiscohookTagEditorFrame(
	{ editorKey, tagName, botProfile, initialMessageData, frameClassName = 'h-[760px]', onMessageDataChange, onSubmitMessageData },
	ref
) {
	const iframeRef = useRef<HTMLIFrameElement | null>(null);
	const requestIdRef = useRef(0);
	const pendingStateRequestsRef = useRef(new Map<string, PendingStateRequest>());
	const [ready, setReady] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [loadTimedOut, setLoadTimedOut] = useState(false);
	const [reloadKey, setReloadKey] = useState(0);

	const editorOrigin = useMemo(() => {
		try {
			const base = typeof window === 'undefined' ? 'http://localhost' : window.location.href;
			return new URL(editorUrl, base).origin;
		} catch {
			return '*';
		}
	}, []);

	const sendInit = useCallback(() => {
		const targetWindow = iframeRef.current?.contentWindow;
		if (!targetWindow) return;

		requestIdRef.current += 1;
		targetWindow.postMessage(
			{
				type: 'jasper:discohook:init',
				requestId: `${editorKey}:${requestIdRef.current}`,
				profile: { username: botProfile?.username ?? 'Jasper', avatar_url: botProfile?.avatarUrl ?? null },
				mode: {
					type: initialMessageData ? 'edit' : 'create',
					messageType: discohookMessageType(initialMessageData)
				},
				messages: supportTagMessageDataToDiscohookMessages(initialMessageData)
			},
			editorOrigin
		);
	}, [botProfile, editorKey, editorOrigin, initialMessageData]);

	useEffect(() => {
		if (ready) sendInit();
	}, [ready, sendInit]);

	useEffect(() => {
		if (ready) return;

		const initialRetryId = window.setTimeout(sendInit, 250);
		const retryIntervalId = window.setInterval(sendInit, 1000);
		return () => {
			window.clearTimeout(initialRetryId);
			window.clearInterval(retryIntervalId);
		};
	}, [ready, sendInit, editorKey, reloadKey]);

	useEffect(() => {
		setReady(false);
		setLoadTimedOut(false);
		setError(null);
	}, [editorKey, reloadKey]);

	useEffect(() => {
		if (ready) {
			setLoadTimedOut(false);
			return;
		}

		const timeoutId = window.setTimeout(() => setLoadTimedOut(true), 6000);
		return () => window.clearTimeout(timeoutId);
	}, [ready, editorKey, reloadKey]);

	const requestMessageData = useCallback(() => {
		const targetWindow = iframeRef.current?.contentWindow;
		if (!targetWindow || !ready) {
			const loadingError = new Error('Tag editor is still loading.');
			setError(loadingError.message);
			return Promise.reject(loadingError);
		}

		requestIdRef.current += 1;
		const requestId = `${editorKey}:state:${requestIdRef.current}`;
		targetWindow.postMessage({ type: 'jasper:discohook:request-state', requestId }, editorOrigin);

		return new Promise<SupportTagMessageData>((resolve, reject) => {
			const timeoutId = window.setTimeout(() => {
				pendingStateRequestsRef.current.delete(requestId);
				const timeoutError = new Error('Timed out while reading the tag editor payload.');
				setError(timeoutError.message);
				reject(timeoutError);
			}, 4000);

			pendingStateRequestsRef.current.set(requestId, { resolve, reject, timeoutId });
		});
	}, [editorKey, editorOrigin, ready]);

	useImperativeHandle(ref, () => ({ requestMessageData }), [requestMessageData]);

	useEffect(() => {
		const pendingRequests = pendingStateRequestsRef.current;
		return () => {
			for (const pendingRequest of pendingRequests.values()) {
				window.clearTimeout(pendingRequest.timeoutId);
				pendingRequest.reject(new Error('Tag editor closed before its payload could be read.'));
			}
			pendingRequests.clear();
		};
	}, []);

	useEffect(() => {
		const handleMessage = (event: MessageEvent) => {
			if (editorOrigin !== '*' && event.origin !== editorOrigin) return;
			const message = event.data as BridgeMessage;
			if (!message || typeof message !== 'object') return;

			if (message.type === 'jasper:discohook:ready') {
				setReady(true);
				setLoadTimedOut(false);
				setError(null);
				return;
			}

			if (
				message.type !== 'jasper:discohook:change' &&
				message.type !== 'jasper:discohook:state' &&
				message.type !== 'jasper:discohook:submit'
			) {
				return;
			}

			setReady(true);
			setLoadTimedOut(false);

			try {
				const nextMessageData = discohookMessagesToSupportTagMessageData(message.messages);
				setError(null);
				onMessageDataChange(nextMessageData);
				if (message.type === 'jasper:discohook:state' && message.requestId) {
					const pendingRequest = pendingStateRequestsRef.current.get(message.requestId);
					if (pendingRequest) {
						pendingStateRequestsRef.current.delete(message.requestId);
						window.clearTimeout(pendingRequest.timeoutId);
						pendingRequest.resolve(nextMessageData);
					}
				}
				if (message.type === 'jasper:discohook:submit') onSubmitMessageData(nextMessageData);
			} catch (caughtError) {
				const errorMessage = caughtError instanceof Error ? caughtError.message : 'Unable to read the tag editor payload.';
				if (message.type === 'jasper:discohook:state' && message.requestId) {
					const pendingRequest = pendingStateRequestsRef.current.get(message.requestId);
					if (pendingRequest) {
						pendingStateRequestsRef.current.delete(message.requestId);
						window.clearTimeout(pendingRequest.timeoutId);
						pendingRequest.reject(new Error(errorMessage));
					}
				}

				if (message.type === 'jasper:discohook:change' && errorMessage === 'Tag message needs content, embeds, or components.') {
					setError(null);
					return;
				}

				setError(errorMessage);
			}
		};

		window.addEventListener('message', handleMessage);
		return () => window.removeEventListener('message', handleMessage);
	}, [editorOrigin, onMessageDataChange, onSubmitMessageData, sendInit]);

	return (
		<div className="grid gap-3">
			<div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-slate-950/40 px-4 py-3">
				<div>
					<p className="text-sm font-black text-white">Tag editor</p>
					<p className="mt-1 text-xs font-semibold text-slate-500">{tagName.trim() || 'New support tag'}</p>
				</div>
				{ready ? (
					<span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs font-black text-emerald-100">
						Ready
					</span>
				) : loadTimedOut ? (
					<button
						className="inline-flex items-center gap-2 rounded-full border border-orange-300/25 bg-orange-300/10 px-3 py-1 text-xs font-black text-orange-100 transition hover:border-orange-300/45 hover:bg-orange-300/16"
						type="button"
						onClick={() => setReloadKey((current) => current + 1)}
					>
						<RefreshCw aria-hidden className="size-3" />
						Retry
					</button>
				) : (
					<span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs font-black text-slate-300">
						<Loader2 aria-hidden className="size-3 animate-spin" />
						Loading
					</span>
				)}
			</div>
			{loadTimedOut && !ready ? (
				<p className="rounded-2xl border border-orange-300/20 bg-orange-300/10 px-4 py-3 text-sm font-semibold text-orange-100">
					The embedded tag editor did not connect. Check that the Discohook editor is running at {editorUrl}, then retry.
				</p>
			) : null}
			{error ? (
				<p className="rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm font-semibold text-red-200">{error}</p>
			) : null}
			<div
				className={`${frameClassName} overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.96),rgba(7,17,31,0.98))] shadow-[0_18px_42px_rgba(0,0,0,0.2)]`}
			>
				<iframe
					key={reloadKey}
					ref={iframeRef}
					className="h-full w-full"
					src={editorUrl}
					title="Support tag editor"
					onLoad={() => setError(null)}
				/>
			</div>
		</div>
	);
});
