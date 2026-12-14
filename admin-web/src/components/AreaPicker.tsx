import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/input';
import { Label } from '@/components/ui/input';
import { useDistrictsQuery, useUpazilasQuery, useUnionsQuery } from '@/api/locationsApi';
import { locName, sortByName } from '@/lib/locations';

export function AreaPicker({
  districtId,
  upazilaId,
  unionId,
  onChange,
  allowUnion = true,
  disabled,
}: {
  districtId: number | null;
  upazilaId: number | null;
  unionId: number | null;
  onChange: (v: { districtId: number | null; upazilaId: number | null; unionId: number | null }) => void;
  allowUnion?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const districts = useDistrictsQuery();
  const upazilas = useUpazilasQuery(districtId ?? 0, { skip: !districtId });
  const unions = useUnionsQuery(upazilaId ?? 0, { skip: !upazilaId || !allowUnion });

  useEffect(() => {
    onChange({ districtId: null, upazilaId: null, unionId: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="space-y-1.5">
        <Label>{t('area.district')}</Label>
        <Select
          value={districtId ?? ''}
          disabled={disabled}
          onChange={(e) => onChange({ districtId: Number(e.target.value), upazilaId: null, unionId: null })}
        >
          <option value="">—</option>
          {sortByName(districts.data?.items ?? []).map((d) => (
            <option key={d.id} value={d.id}>
              {locName(d)}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>{t('area.upazila')}</Label>
        <Select
          value={upazilaId ?? ''}
          disabled={disabled || !districtId}
          onChange={(e) =>
            onChange({
              districtId,
              upazilaId: e.target.value ? Number(e.target.value) : null,
              unionId: null,
            })
          }
        >
          <option value="">—</option>
          {sortByName(upazilas.data?.items ?? []).map((u) => (
            <option key={u.id} value={u.id}>
              {locName(u)}
            </option>
          ))}
        </Select>
      </div>
      {allowUnion ? (
        <div className="space-y-1.5">
          <Label>{t('area.union')}</Label>
          <Select
            value={unionId ?? ''}
            disabled={disabled || !upazilaId}
            onChange={(e) =>
              onChange({
                districtId,
                upazilaId,
                unionId: e.target.value ? Number(e.target.value) : null,
              })
            }
          >
            <option value="">—</option>
            {sortByName(unions.data?.items ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {locName(u)}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
    </div>
  );
}
