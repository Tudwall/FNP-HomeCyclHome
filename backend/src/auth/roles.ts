export const Role = {
  Admin: 'admin',
  Mechanic: 'mechanic',
} as const;

export type Role = (typeof Role)[keyof typeof Role];
