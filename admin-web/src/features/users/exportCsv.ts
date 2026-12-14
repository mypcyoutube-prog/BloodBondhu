import { API_BASE_URL } from '@/lib/constants';
import { getAccessToken } from '@/lib/auth-store';
import { toQuery } from '@/api/baseApi';

export async function exportUsersCsv(params: {
  blood_group?: string;
  status?: string;
}): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/admin/users/export${toQuery(params)}`, {
    headers: { Authorization: `Bearer ${getAccessToken() ?? ''}` },
  });
  if (!res.ok) throw new Error('export failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `users-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
