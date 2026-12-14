import { useTranslation } from 'react-i18next';
import { useSeo } from '@/lib/seo';

export function TermsPage() {
  const { t } = useTranslation();
  useSeo({ title: `${t('footer.terms')} — BloodBD`, path: '/terms' });
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('footer.terms')}</h1>
      <div className="space-y-3 text-sm text-gray-600">
        <p>BloodBD একটি স্বেচ্ছাসেবী রক্তদান সংযোগ প্ল্যাটফর্ম। এখানে প্রদত্ত তথ্য সাধারণ তথ্য, চিকিৎসা পরামর্শ নয়।</p>
        <p>ভুয়া তথ্য দেওয়া বা প্ল্যাটফর্মের অপব্যবহার করা হলে অ্যাকাউন্ট স্থগিত করা হতে পারে।</p>
        <p>রক্তদান সম্পূর্ণ স্বেচ্ছাসেবী ও বিনামূল্যে। কোনো আর্থিক লেনদেন প্ল্যাটফর্মের অংশ নয়।</p>
      </div>
    </div>
  );
}
