import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, requireDashboardPluginPermission } from '../../../../../../../core/lib/dashboardApi';
import { serializeDashboardStaffTag } from '../../../../../../lib/dashboardStaffTags';

export class UserRoute extends Route {
  public override async run(request: Route.Request, response: Route.Response) {
    const actor = authenticateDashboardRequest(request, response);
    if (!actor) return;

    const access = await requireDashboardPluginPermission(this.container, actor, request.params.guildId, response, 'staff-tags', 'tag-read');
    if (!access) return;

    const service = this.container.services.staffTags!.tags;
    const tags = await service.listTags(request.params.guildId);
    response.json({ tags: tags.map((tag) => serializeDashboardStaffTag(tag, service.toEditableMessageData(tag))) });
  }
}
