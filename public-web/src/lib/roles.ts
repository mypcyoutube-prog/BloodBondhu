export interface AdminRoleRow {
  id: number;
  role: string;
  scope_type: string;
  scope_id: number | null;
  status: string;
  district_bn?: string | null;
  district_en?: string | null;
  upazila_bn?: string | null;
  upazila_en?: string | null;
  union_bn?: string | null;
  union_en?: string | null;
}

export const ROLE_TITLES_BN: Record<string, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  district_leader: 'জেলা প্রতিনিধি',
  district_assistant: 'জেলা সহকারী',
  upazila_mod: 'উপজেলা মডারেটর',
  union_mod: 'ইউনিয়ন মডারেটর',
};
