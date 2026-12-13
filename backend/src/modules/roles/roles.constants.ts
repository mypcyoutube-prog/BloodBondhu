export type RoleName =
  | 'super_admin'
  | 'district_leader'
  | 'district_assistant'
  | 'upazila_mod'
  | 'union_mod'
  | 'user';

export type ScopeType = 'country' | 'district' | 'upazila' | 'union';

export const ROLE_RANK: Record<RoleName, number> = {
  super_admin: 100,
  district_leader: 80,
  district_assistant: 60,
  upazila_mod: 40,
  union_mod: 20,
  user: 0
};

export const ROLE_SCOPE: Record<Exclude<RoleName, 'user'>, ScopeType> = {
  super_admin: 'country',
  district_leader: 'district',
  district_assistant: 'district',
  upazila_mod: 'upazila',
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

export const MAX_DISTRICT_ASSISTANTS = Number(process.env.MAX_DISTRICT_ASSISTANTS ?? 3);
export const MAX_UPAZILA_MODS = Number(process.env.MAX_UPAZILA_MODS ?? 3);
export const MAX_UNION_MODS = Number(process.env.MAX_UNION_MODS ?? 2);

export const ROLE_CAPACITY: Partial<Record<RoleName, number>> = {
  district_assistant: MAX_DISTRICT_ASSISTANTS,
  upazila_mod: MAX_UPAZILA_MODS,
  union_mod: MAX_UNION_MODS
};
