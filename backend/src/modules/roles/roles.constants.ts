export type RoleName =
  | 'owner'
  | 'district_moderator'
  | 'volunteer'
  | 'upazila_moderator'
  | 'union_mod'
  | 'user';

export type ScopeType = 'country' | 'district' | 'upazila' | 'union';

export const ROLE_RANK: Record<RoleName, number> = {
  owner: 100,
  district_moderator: 80,
  volunteer: 60,
  upazila_moderator: 40,
  union_mod: 20,
  user: 0
};

export const ROLE_SCOPE: Record<Exclude<RoleName, 'user'>, ScopeType> = {
  owner: 'country',
  district_moderator: 'district',
  volunteer: 'district',
  upazila_moderator: 'upazila',
  union_mod: 'union'
};

export interface Assignment {
  role: RoleName;
  scope_type: ScopeType;
  scope_id: number | null;
}

export interface ScopeLocation {
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
}

// Legacy rank/capacity kept so historical volunteer (formerly
// district_assistant) assignments stay valid. New proposals of this role are
// closed: volunteers are managed by the volunteers module, and the assignment
// enum only accepts owner / district_moderator / upazila_moderator / union_mod.
export const MAX_VOLUNTEERS_PER_DISTRICT = Number(
  process.env.MAX_DISTRICT_ASSISTANTS ?? 3
);
export const MAX_UPAZILA_MODERATORS = Number(
  process.env.MAX_UPAZILA_MODERATORS ?? process.env.MAX_UPAZILA_MODS ?? 3
);
export const MAX_UNION_MODS = Number(process.env.MAX_UNION_MODS ?? 2);

export const ROLE_CAPACITY: Partial<Record<RoleName, number>> = {
  volunteer: MAX_VOLUNTEERS_PER_DISTRICT,
  upazila_moderator: MAX_UPAZILA_MODERATORS,
  union_mod: MAX_UNION_MODS
};

// Roles that can still be proposed through the assignment workflow.
export const ASSIGNABLE_ROLES = [
  'owner',
  'district_moderator',
  'upazila_moderator',
  'union_mod'
] as const satisfies readonly Exclude<RoleName, 'user' | 'volunteer'>[];

export const ASSIGNMENT_ROLE_FILTERS = [
  'owner',
  'district_moderator',
  'volunteer',
  'upazila_moderator',
  'union_mod'
] as const;

export const CURRENT_POLICY_VERSION = '2026-01';
