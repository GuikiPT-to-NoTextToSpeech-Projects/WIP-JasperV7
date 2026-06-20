import { Route } from '@sapphire/plugin-api';
import {
  authenticateDashboardRequest,
  consumeDashboardRateLimit,
  requireDashboardPluginPermission
} from '../../../../../../../../core/lib/dashboardApi';
import { serializeDashboardStaffTag } from '../../../../../../../lib/dashboardStaffTags';

export class UserRoute extends Route {
  public override async run(request: Route.Request, response: Route.Response) {
    const actor = authenticateDashboardRequest(request, response);
    if (!actor) return;

    const access = await requireDashboardPluginPermission(this.container, actor, request.params.guildId, response, 'staff-tags', 'tag-delete');
    if (!access) return;
    if (
      !consumeDashboardRateLimit(this.container, response, {
        bucket: 'dashboard.staff_tags.delete',
        key: `guild:${request.params.guildId}:user:${actor.userId}`,
        limit: 12,
        windowMs: 60_000
      })
    )
      return;

    const service = this.container.services.staffTags!.tags;
    const tag = await service.deleteTag(request.params.guildId, request.params.tagName);
    if (!tag) {
      response.notFound({ error: 'Staff tag command was not found.' });
      return;
    }

    void this.container.services.core?.audit.record({
      guildId: request.params.guildId,
      actorId: actor.userId,
      action: 'dashboard.staff_tag.delete',
      targetType: 'staff_tag',
      targetId: tag.name,
      metadata: { capability: 'staff-tags/tag-delete' }
    });

    response.json({ tag: serializeDashboardStaffTag(tag, service.toEditableMessageData(tag)) });
  }
}
