import { useTranslation } from 'react-i18next';
import { useSeo } from '@/lib/seo';
import { Card } from '@/components/ui';

const COMPATIBILITY: Record<string, string[]> = {
  'O-': ['O-'],
  'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'],
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-']
};

export function LearnPage() {
  const { t } = useTranslation();

  useSeo({
    title: `${t('learn.title')} — BloodBD`,
    description: t('learn.title'),
    path: '/learn'
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">{t('learn.title')}</h1>

      <Card className="p-6">
        <h2 className="text-lg font-semibold">{t('learn.whoCanDonate')}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-gray-600">
          <li>{t('learn.items.age')}</li>
          <li>{t('learn.items.weight')}</li>
          <li>{t('learn.items.healthy')}</li>
        </ul>
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-semibold">{t('learn.beforeAfter')}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-gray-600">
          <li>{t('learn.items.before')}</li>
          <li>{t('learn.items.after')}</li>
        </ul>
      </Card>

      <Card className="overflow-x-auto p-6">
        <h2 className="text-lg font-semibold">{t('learn.compatibility')}</h2>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b text-left text-gray-500">
              <th className="py-2 pr-4">{t('donors.bloodGroup')}</th>
              <th className="py-2">{t('learn.compatibility')}</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(COMPATIBILITY).map(([group, canReceive]) => (
              <tr key={group} className="border-b last:border-0">
                <td className="py-2 pr-4 font-bold text-primary">{group}</td>
                <td className="py-2 text-gray-600">{canReceive.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t('learn.disclaimer')}</p>
    </div>
  );
}
