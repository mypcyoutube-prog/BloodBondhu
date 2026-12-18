import { z } from 'zod';

const localizedText = z.string().trim().min(1).max(120);
const optionalLocalized = z.string().trim().max(255).nullable().optional();
const optionalShort = z.string().trim().max(60).nullable().optional();
const optionalUrl = z.string().trim().max(500).nullable().optional();

export const bannerUpsertSchema = z
  .object({
    title_bn: localizedText,
    title_en: localizedText,
    subtitle_bn: optionalLocalized,
    subtitle_en: optionalLocalized,
    cta_label_bn: optionalShort,
    cta_label_en: optionalShort,
    image_url: optionalUrl,
    link_url: optionalUrl,
    sort_order: z.coerce.number().int().min(0).max(999).optional(),
    is_active: z.boolean().optional()
  })
  .strict();

export const bannerPatchSchema = bannerUpsertSchema.partial();

export const featuredDonorSchema = z
  .object({
    user_id: z.coerce.number().int().positive(),
    sort_order: z.coerce.number().int().min(0).max(999).optional()
  })
  .strict();

export const bannerListQuerySchema = z.object({
  include_inactive: z.coerce.boolean().optional()
});
