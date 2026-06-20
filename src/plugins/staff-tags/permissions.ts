import type { JasperPluginPermissionManifest } from '../../lib/plugins/types';
import type { GuildAccessPolicy } from '../guild-config/services/GuildAccessPolicyService';

const pluginAdminPolicy = { allowManageGuild: true } satisfies GuildAccessPolicy;

export const staffTagsPermissionPolicies = {
  use: pluginAdminPolicy,
  read: pluginAdminPolicy,
  write: pluginAdminPolicy,
  delete: pluginAdminPolicy
};

export const staffTagsPluginPermissions = [
  {
    key: 'use',
    label: 'Command usage',
    description: 'Use configured staff tag prefix commands such as !lvl5.',
    commandNames: ['prefix staff tag commands'],
    defaultPolicy: staffTagsPermissionPolicies.use,
    dashboardAccess: true
  },
  {
    key: 'tag-read',
    label: 'Command library access',
    description: 'View staff tag commands from the dashboard.',
    commandNames: ['Staff Tags dashboard'],
    defaultPolicy: staffTagsPermissionPolicies.read,
    dashboardAccess: true
  },
  {
    key: 'tag-write',
    label: 'Command editing',
    description: 'Create and edit staff tag commands from the dashboard.',
    commandNames: ['Staff Tags dashboard create/edit'],
    defaultPolicy: staffTagsPermissionPolicies.write,
    dashboardAccess: true
  },
  {
    key: 'tag-delete',
    label: 'Command deletion',
    description: 'Delete staff tag commands from the dashboard.',
    commandNames: ['Staff Tags dashboard delete'],
    defaultPolicy: staffTagsPermissionPolicies.delete,
    dashboardAccess: true
  }
] as const satisfies readonly JasperPluginPermissionManifest[];
