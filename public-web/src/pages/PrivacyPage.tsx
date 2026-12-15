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
        <p>আপনি চাইলে যেকোনো সময় অ্যাকাউন্ট মুছে ফেলতে পারেন। ৩০ দিনের গ্রেস পিরিয়ডের মধ্যে লগইন করে ডিলিট বাতিল করা যায়। গ্রেস পিরিয়ড শেষে ব্যক্তিগত তথ্য (ফোন নম্বর, নাম, ছবি, ইমেইল, ঠিকানা) নাম-না-জানা করে দেওয়া হয় — ফোন নম্বরটি নতুন অ্যাকাউন্টে আবার ব্যবহার করা যায়; শুধু পরিচয়হীন রক্তদানের পরিসংখ্যান ও অডিট লগ দায়বদ্ধতার জন্য রাখা হয়।</p>
        <p>যোগাযোগ: support@bloodbd.example</p>
      </div>
    </div>
  );
}
