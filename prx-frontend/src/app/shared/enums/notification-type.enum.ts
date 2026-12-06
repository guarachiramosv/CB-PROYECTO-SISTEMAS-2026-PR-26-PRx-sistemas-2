export const NotificationType = {
  invitacion_repositorio: 'invitacion_repositorio',
  solicitud_union_repositorio: 'solicitud_union_repositorio',
} as const;

export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];
