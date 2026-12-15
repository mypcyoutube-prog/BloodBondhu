export type NotificationType =
  | 'BLOOD_REQUEST_MATCH'
  | 'REQUEST_RESPONSE'
  | 'REQUEST_FULFILLED'
  | 'REQUEST_HIDDEN'
  | 'REQUEST_ESCALATED'
  | 'ASSIGNMENT_PROPOSED'
  | 'ASSIGNMENT_APPROVED'
  | 'ASSIGNMENT_REJECTED'
  | 'ROLE_REMOVED'
  | 'DELETE_REQUEST_PENDING'
  | 'DELETE_APPROVED'
  | 'DELETE_REJECTED'
  | 'DONATION_REMINDER'
  | 'BROADCAST'
  | 'EVENT'
  | 'BADGE_EARNED'
  | 'VERIFIED'
  | 'SUSPENDED'
  | 'ACCOUNT_DELETE_REQUESTED';

export interface NotificationTemplate {
  title_bn: string;
  title_en: string;
  body_bn: string;
  body_en: string;
}

export const TEMPLATES: Record<NotificationType, NotificationTemplate> = {
  ACCOUNT_DELETE_REQUESTED: {
    title_bn: 'অ্যাকাউন্ট ডিলিটের অনুরোধ',
    title_en: 'Account deletion requested',
    body_bn: 'আপনার অ্যাকাউন্ট ডিলিটের অনুরোধ হয়েছে। {date} এর মধ্যে অ্যাপে লগইন করে Profile → Delete my account থেকে বাতিল করতে পারবেন।',
    body_en: 'Your account deletion was requested. Log in to the app and cancel from Profile → Delete my account before {date}.'
  },
  BLOOD_REQUEST_MATCH: {
    title_bn: 'রক্তের প্রয়োজনে',
    title_en: 'Blood needed near you',
    body_bn: '{district} এ {blood_group} রক্তের {bags} ব্যাগ দরকার। আপনি পারলে সাড়া দিন।',
    body_en: '{bags} bag(s) of {blood_group} blood needed in {district}. Respond if you can donate.'
  },
  REQUEST_RESPONSE: {
    title_bn: 'একজন ডোনার সাড়া দিয়েছেন',
    title_en: 'A donor responded',
    body_bn: 'আপনার রক্তের অনুরোধে {donor_name} আসতে রাজি হয়েছেন।',
    body_en: '{donor_name} agreed to come for your blood request.'
  },
  REQUEST_FULFILLED: {
    title_bn: 'অনুরোধ পূরণ হয়েছে',
    title_en: 'Request fulfilled',
    body_bn: 'রক্তের অনুরোধটি পূরণ হয়েছে। সাড়া দেওয়ার জন্য ধন্যবাদ।',
    body_en: 'The blood request has been fulfilled. Thank you for responding.'
  },
  REQUEST_HIDDEN: {
    title_bn: 'অনুরোধ সরানো হয়েছে',
    title_en: 'Request hidden',
    body_bn: 'মডারেটর কর্তৃক পরীক্ষার জন্য আপনার অনুরোধটি সরানো হয়েছে। কারণ: {reason}',
    body_en: 'Your request was hidden by a moderator for review. Reason: {reason}'
  },
  REQUEST_ESCALATED: {
    title_bn: 'অনুরোধ এসকেলেট হয়েছে',
    title_en: 'Request escalated',
    body_bn: '{area} এ একটি অনুরোধ দীর্ঘ সময় অমীমাংসিত রয়েছে, অনুগ্রহ করে দেখুন।',
    body_en: 'A request in {area} has been unresolved for a while. Please review it.'
  },
  ASSIGNMENT_PROPOSED: {
    title_bn: 'নতুন পদোন্নতির প্রস্তাব',
    title_en: 'New appointment proposal',
    body_bn: '{proposer} {role} পদের প্রস্তাব দিয়েছেন। অনুমোদনের অপেক্ষায় আছে।',
    body_en: '{proposer} proposed {role}. It is waiting for approval.'
  },
  ASSIGNMENT_APPROVED: {
    title_bn: 'দায়িত্ব অনুমোদিত',
    title_en: 'Role approved',
    body_bn: 'আপনার {role} দায়িত্ব অনুমোদিত হয়েছে। এখন থেকে কার্যকর।',
    body_en: 'Your {role} role has been approved and is now active.'
  },
  ASSIGNMENT_REJECTED: {
    title_bn: 'প্রস্তাব বাতিল',
    title_en: 'Proposal rejected',
    body_bn: '{role} পদের প্রস্তাবটি বাতিল করা হয়েছে। কারণ: {reason}',
    body_en: 'The {role} proposal was rejected. Reason: {reason}'
  },
  ROLE_REMOVED: {
    title_bn: 'দায়িত্ব প্রত্যাহার',
    title_en: 'Role removed',
    body_bn: 'আপনার {role} দায়িত্ব প্রত্যাহার করা হয়েছে।',
    body_en: 'Your {role} role has been removed.'
  },
  DELETE_REQUEST_PENDING: {
    title_bn: 'মুছে ফেলার অনুরোধ',
    title_en: 'Deletion requested',
    body_bn: 'একজন মডারেটর {target} মুছে ফেলার অনুরোধ করেছেন। কারণ: {reason}',
    body_en: 'A moderator requested deletion of a {target}. Reason: {reason}'
  },
  DELETE_APPROVED: {
    title_bn: 'মুছে ফেলা অনুমোদিত',
    title_en: 'Deletion approved',
    body_bn: 'আপনার মুছে ফেলার অনুরোধ অনুমোদিত হয়েছে।',
    body_en: 'Your deletion request has been approved.'
  },
  DELETE_REJECTED: {
    title_bn: 'মুছে ফেলা বাতিল',
    title_en: 'Deletion rejected',
    body_bn: 'আপনার মুছে ফেলার অনুরোধ বাতিল করা হয়েছে।',
    body_en: 'Your deletion request was rejected.'
  },
  DONATION_REMINDER: {
    title_bn: 'আবার রক্ত দেওয়ার সময়',
    title_en: 'You can donate again',
    body_bn: 'আপনি এখন আবার রক্ত দিতে পারেন। একটি জীবন বাঁচাতে এগিয়ে আসুন।',
    body_en: 'You are now eligible to donate blood again. Help save a life.'
  },
  BROADCAST: {
    title_bn: '{title}',
    title_en: '{title}',
    body_bn: '{body}',
    body_en: '{body}'
  },
  EVENT: {
    title_bn: 'নতুন ইভেন্ট',
    title_en: 'New event',
    body_bn: '{title} — {venue}, {date}',
    body_en: '{title} — {venue}, {date}'
  },
  BADGE_EARNED: {
    title_bn: 'নতুন ব্যাজ',
    title_en: 'New badge',
    body_bn: 'অভিনন্দন! আপনি "{badge}" ব্যাজ অর্জন করেছেন।',
    body_en: 'Congratulations! You earned the "{badge}" badge.'
  },
  VERIFIED: {
    title_bn: 'ভেরিফায়েড হয়েছেন',
    title_en: 'You are verified',
    body_bn: 'আপনার অ্যাকাউন্ট ভেরিফায়েড করা হয়েছে। এখন আপনার প্রোফাইলে ভেরিফায়েড ব্যাজ দেখা যাবে।',
    body_en: 'Your account is verified. A verified badge now shows on your profile.'
  },
  SUSPENDED: {
    title_bn: 'অ্যাকাউন্ট সাময়িক বন্ধ',
    title_en: 'Account suspended',
    body_bn: 'নিয়ম লঙ্ঘনের কারণে আপনার অ্যাকাউন্ট সাময়িকভাবে বন্ধ করা হয়েছে। কারণ: {reason}',
    body_en: 'Your account has been suspended for a policy violation. Reason: {reason}'
  }
};

export function renderTemplate(
  type: NotificationType,
  language: 'bn' | 'en',
  params: Record<string, string | number> = {}
): { title: string; body: string } {
  const t = TEMPLATES[type] ?? TEMPLATES.BROADCAST;
  const fill = (s: string): string => {
    let out = s;
    for (const [k, v] of Object.entries(params)) {
      out = out.replaceAll(`{${k}}`, String(v));
    }
    return out;
  };
  return language === 'en'
    ? { title: fill(t.title_en), body: fill(t.body_en) }
    : { title: fill(t.title_bn), body: fill(t.body_bn) };
}
