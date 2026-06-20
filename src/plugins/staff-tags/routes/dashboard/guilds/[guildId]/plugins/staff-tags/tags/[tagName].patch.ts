import { Route } from '@sapphire/plugin-api';
import {
  authenticateDashboardRequest,
  consumeDashboardRateLimit,
  requireDashboardPluginPermission
} from '../../../../../../../../core/lib/dashboardApi';
import { serializeDashboardStaffTag, validateDashboardStaffTagUpdate } from '../../../../../../../lib/dashboardStaffTags';
import { StaffTagDuplicateNameError, StaffTagValidationError } from '../../../../../../../services/StaffTagService';

export class UserRoute extends Route {
  public override async run(request: Route.Request, response: Route.Response) {
    const actor = authenticateDashboardRequest(request, response);
    if (!actor) return;

    const access = await requireDashboardPluginPermission(this.container, actor, request.params.guildId, response, 'staff-tags', 'tag-write');
    if (!access) return;
    if (
      !consumeDashboardRateLimit(this.container, response, {
        bucket: 'dashboard.staff_tags.write',
        key: `guild:${request.params.guildId}:user:${actor.userId}`,
        limit: 30,
        windowMs: 60_000
      })
    )
      return;

    const input = validateDashboardStaffTagUpdate(await request.readBodyJson());
    if (!input.ok) {
      response.badRequest({ error: input.error });
      return;
    }

    try {
      const service = this.container.services.staffTags!.tags;
      const tag = await service.updateTag(request.params.guildId, request.params.tagName, {
        ...input.value,
        userId: actor.userId
      });
      if (!tag) {
        response.notFound({ error: 'Staff tag command was not found.' });
        return;
      }

      void this.container.services.core?.audit.record({
        guildId: request.params.guildId,
        actorId: actor.userId,
        action: 'dashboard.staff_tag.update',
        targetType: 'staff_tag',
        targetId: tag.name,
        metadata: { capability: 'staff-tags/tag-write', previousName: request.params.tagName, rich: Boolean(tag.messageData) }
      });

      response.json({ tag: serializeDashboardStaffTag(tag, service.toEditableMessageData(tag)) });
    } catch (error) {
      if (error instanceof StaffTagValidationError || error instanceof StaffTagDuplicateNameError) {
        response.badRequest({ error: error.message });
        return;
      }

      throw error;
    }
  }
}
