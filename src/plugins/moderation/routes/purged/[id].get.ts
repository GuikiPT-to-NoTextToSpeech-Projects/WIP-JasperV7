import { Route } from '@sapphire/plugin-api';
import type { PurgedMessagesData } from '../../services/PurgedMessagesCache';

export class UserRoute extends Route {
	public override run(request: Route.Request, response: Route.Response) {
		const url = new URL(request.url ?? '', `http://${request.headers.host}`);
		const id = url.pathname.split('/').filter(Boolean).at(-1);
		const data = id ? this.container.services.moderation?.purgedMessages.get(id) : null;

		if (!data) {
			response.setHeader('content-type', 'text/html; charset=utf-8');
			response.end(renderErrorPage('Link expired or invalid.'));
			return;
		}

		response.setHeader('content-type', 'text/html; charset=utf-8');
		response.end(renderArchivePage(data));
	}
}

function renderArchivePage(data: PurgedMessagesData) {
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Purged Messages - ${escapeHtml(data.channelName)}</title>
<style>
body{margin:0;background:#313338;color:#dbdee1;font:15px/1.4 system-ui,-apple-system,Segoe UI,sans-serif}.wrap{max-width:980px;margin:0 auto;padding:24px}.head{border-bottom:1px solid #4e5058;padding-bottom:16px;margin-bottom:16px}h1{margin:0 0 8px;font-size:24px}.meta{color:#b5bac1}.msg{display:grid;grid-template-columns:44px 1fr;gap:12px;padding:8px 0}.avatar{width:40px;height:40px;border-radius:50%;background:#5865f2}.name{font-weight:700;color:#f2f3f5}.time{color:#949ba4;font-size:12px;margin-left:8px}.content{white-space:pre-wrap;word-break:break-word}.reply{color:#949ba4;font-size:13px;margin-bottom:2px}
</style>
</head>
<body><main class="wrap"><section class="head"><h1>Purged Messages</h1><div class="meta">#${escapeHtml(data.channelName)} - ${escapeHtml(data.purgedTime)} - ${data.messages.length} message(s)</div></section>${data.messages.map(renderMessage).join('')}</main></body></html>`;
}

function renderMessage(message: {
	username: string;
	discriminator: string;
	timestamp: string;
	content: string;
	avatarUrl?: string;
	isReply: boolean;
}) {
	const avatar = message.avatarUrl ?? 'https://cdn.discordapp.com/embed/avatars/0.png';
	return `<article class="msg"><img class="avatar" src="${escapeAttribute(avatar)}" alt=""><div>${message.isReply ? '<div class="reply">Reply</div>' : ''}<div><span class="name">${escapeHtml(message.username)}</span><span class="time">${escapeHtml(message.timestamp)}</span></div><div class="content">${escapeHtml(message.content)}</div></div></article>`;
}

function renderErrorPage(message: string) {
	return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Purged Messages</title><style>body{background:#313338;color:#dbdee1;font:16px system-ui;display:grid;place-items:center;min-height:100vh;margin:0}</style></head><body>${escapeHtml(message)}</body></html>`;
}

function escapeHtml(value: string) {
	return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character]!);
}

function escapeAttribute(value: string) {
	return escapeHtml(value).replace(/`/g, '&#096;');
}
