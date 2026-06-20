import { Route } from '@sapphire/plugin-api';
import {
	authenticateDashboardRequest,
	isRecord,
	isSnowflake,
	requireDashboardGuildAccess,
	resolveDashboardUser
} from '../../../../../lib/dashboardApi';

const MAX_IDS_PER_REQUEST = 25;

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardGuildAccess(this.container, actor, request.params.guildId, response);
		if (!access) return;

		const body = await request.readBodyJson();
		const parsed = parseResolveUsersBody(body);
		if (!parsed.ok) {
			response.badRequest({ error: parsed.error });
			return;
		}

		const results = await Promise.all(parsed.value.ids.map(async (id) => ({ id, user: await resolveDashboardUser(access.guild, id) })));

		response.json({
			users: results.flatMap((entry) => (entry.user ? [entry.user] : [])),
			missingIds: results.flatMap((entry) => (entry.user ? [] : [entry.id]))
		});
	}
}

function parseResolveUsersBody(body: unknown) {
	if (!isRecord(body)) {
		return { ok: false as const, error: 'Expected an ids array.' };
	}

	const idsValue = body.ids;
	if (!Array.isArray(idsValue)) {
		return { ok: false as const, error: 'Expected an ids array.' };
	}

	if (!idsValue.every(isSnowflake)) return { ok: false as const, error: 'User IDs must be valid Discord snowflakes.' };

	const ids = [...new Set(idsValue)];
	if (ids.length === 0) return { ok: false as const, error: 'Provide at least one Discord user ID.' };
	if (ids.length > MAX_IDS_PER_REQUEST) return { ok: false as const, error: `Resolve at most ${MAX_IDS_PER_REQUEST} IDs at a time.` };

	return { ok: true as const, value: { ids } };
}
