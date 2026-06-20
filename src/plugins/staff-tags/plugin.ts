import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from '../../lib/plugins/types';
import { staffTagsPluginPermissions } from './permissions';
import { StaffTagService } from './services/StaffTagService';

export const staffTagsPluginManifest: JasperPluginManifest = {
  id: 'staff-tags',
  name: 'Staff Tags',
  version: '0.1.0',
  description: 'Configurable staff-only prefix commands for reusable channel messages.',
  dependencies: ['core', 'guild-config'],
  guildToggleable: true,
  dashboard: {
    configurable: true,
    permissions: staffTagsPluginPermissions,
    readPolicy: { allowManageGuild: true },
    writePolicy: { allowManageGuild: true },
    navLabel: 'Staff Tags',
    summary: 'Create staff-only prefix commands such as !lvl5 that send reusable messages to the current channel.'
  }
};

export class StaffTagsPlugin implements JasperPlugin {
  public readonly manifest = staffTagsPluginManifest;

  public constructor(public readonly rootPath: string) { }

  public registerContainer({ container }: JasperPluginContext) {
    container.services.staffTags = {
      tags: new StaffTagService(container.database)
    };
  }
}
