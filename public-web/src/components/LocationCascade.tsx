import { useTranslation } from 'react-i18next';
import { useDistrictsQuery, useUpazilasQuery, useUnionsQuery } from '@/api/publicApi';
import { locName, sortByName } from '@/lib/locations';
import { Label, Select } from './ui';

export function LocationCascade({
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

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="space-y-1.5">
        <Label htmlFor="lc-district">{t('donors.district')}</Label>
        <Select
          id="lc-district"
          value={districtId ?? ''}
          disabled={disabled}
          onChange={(e) =>
            onChange({ districtId: e.target.value ? Number(e.target.value) : null, upazilaId: null, unionId: null })
          }
        >
          <option value="">{t('donors.select')}</option>
          {sortByName(districts.data?.items ?? []).map((d) => (
            <option key={d.id} value={d.id}>
              {locName(d)}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="lc-upazila">{t('donors.upazila')}</Label>
        <Select
          id="lc-upazila"
          value={upazilaId ?? ''}
          disabled={disabled || !districtId}
          onChange={(e) =>
            onChange({
              districtId,
              upazilaId: e.target.value ? Number(e.target.value) : null,
              unionId: null
            })
          }
        >
          <option value="">{t('donors.any')}</option>
          {sortByName(upazilas.data?.items ?? []).map((u) => (
            <option key={u.id} value={u.id}>
              {locName(u)}
            </option>
          ))}
        </Select>
      </div>
      {allowUnion ? (
        <div className="space-y-1.5">
          <Label htmlFor="lc-union">{t('donors.union')}</Label>
          <Select
            id="lc-union"
            value={unionId ?? ''}
            disabled={disabled || !upazilaId}
            onChange={(e) =>
              onChange({
                districtId,
                upazilaId,
                unionId: e.target.value ? Number(e.target.value) : null
              })
            }
          >
            <option value="">{t('donors.any')}</option>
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

export function BloodGroupPicker({
  value,
  onChange,
  id = 'bg-picker',
}: {
  value: string;
  onChange: (g: string) => void;
  id?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{t('donors.bloodGroup')}</Label>
      <div role="radiogroup" aria-label={t('donors.bloodGroup')} className="flex flex-wrap gap-2">
        {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={value === g}
            onClick={() => onChange(g)}
            className={`h-10 w-14 rounded-full border text-sm font-bold transition-colors ${
              value === g
                ? 'border-primary bg-primary text-white'
                : 'border-gray-300 bg-white text-gray-700 hover:border-primary'
            }`}
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  );
}
