import { Route } from '@sapphire/plugin-api';
import {
  authenticateDashboardRequest,
  consumeDashboardRateLimit,
  requireDashboardPluginPermission
} from '../../../../../../../core/lib/dashboardApi';
import { serializeDashboardStaffTag, validateDashboardStaffTagCreate } from '../../../../../../lib/dashboardStaffTags';
import { StaffTagDuplicateNameError, StaffTagValidationError } from '../../../../../../services/StaffTagService';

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

    const input = validateDashboardStaffTagCreate(await request.readBodyJson());
    if (!input.ok) {
      response.badRequest({ error: input.error });
      return;
    }

    try {
      const service = this.container.services.staffTags!.tags;
      const wasEnabled = await this.container.services.guildConfig!.config.isPluginEnabled(request.params.guildId, 'staff-tags');
      const tag = await service.createTag({
        guildId: request.params.guildId,
        userId: actor.userId,
        ...input.value
      });
      const autoEnabled = !wasEnabled && access.hasManageGuild;
      if (autoEnabled) await this.container.services.guildConfig!.config.setPluginEnabled(request.params.guildId, 'staff-tags', true);

      void this.container.services.core?.audit.record({
        guildId: request.params.guildId,
        actorId: actor.userId,
        action: 'dashboard.staff_tag.create',
        targetType: 'staff_tag',
        targetId: tag.name,
        metadata: { capability: 'staff-tags/tag-write', rich: Boolean(tag.messageData), autoEnabled }
      });

      response.json({ tag: serializeDashboardStaffTag(tag, service.toEditableMessageData(tag)), pluginEnabled: wasEnabled || autoEnabled });
    } catch (error) {
      if (error instanceof StaffTagValidationError || error instanceof StaffTagDuplicateNameError) {
        response.badRequest({ error: error.message });
        return;
      }

      throw error;
    }
  }
}
