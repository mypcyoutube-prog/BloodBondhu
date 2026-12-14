import { useTranslation } from 'react-i18next';
import { useSeo } from '@/lib/seo';

export function PrivacyPage() {
  const { t } = useTranslation();
  useSeo({ title: `${t('footer.privacy')} — BloodBD`, path: '/privacy' });
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t('footer.privacy')}</h1>
      <div className="space-y-3 text-sm text-gray-600">
        <p>আমরা আপনার নাম, মোবাইল নম্বর, রক্তের গ্রুপ ও এলাকা সংরক্ষণ করি — শুধুমাত্র রক্তদান সংযোগের জন্য।</p>
        <p>ফোন নম্বর শুধু লগইন করা ব্যবহারকারীরা দেখতে পান এবং প্রতিটি বার দেখা হলে তা লগে সংরক্ষিত হয়।</p>
        <p>আপনি চাইলে যেকোনো সময় অ্যাকাউন্ট মুছে ফেলতে পারেন। ৩০ দিনের গ্রেস পিরিয়ড পরে ব্যক্তিগত তথ্য মুছে যাবে।</p>
        <p>যোগাযোগ: support@bloodbd.example</p>
      </div>
    </div>
  );
}
