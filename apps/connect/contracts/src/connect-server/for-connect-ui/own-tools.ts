export const OWN_TOOLS = [
  'schedule',
  'schedules',
  'reschedule',
  'unschedule',
  'remember',
  'forget',
  'local_apps',
  'add_app',
  'reload_app',
] as const;

export type OwnToolName = (typeof OWN_TOOLS)[number];
