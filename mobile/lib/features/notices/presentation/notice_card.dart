import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../data/notice_models.dart';

/// One notice card. Variants:
///  - urgent   : primary-soft background with a red left border
///  - safety   : orange chip
///  - default  : plain surface with a colored type chip
class NoticeCard extends StatelessWidget {
  const NoticeCard({
    super.key,
    required this.notice,
    this.onTap,
    this.showUnreadDot = false,
  });

  final Notice notice;
  final VoidCallback? onTap;
  final bool showUnreadDot;

  static const _typeMeta = <String, (IconData, Color, String)>{
    'urgent': (Icons.priority_high, AppColors.danger, 'urgent'),
    'event': (Icons.event, AppColors.info, 'event'),
    'safety': (Icons.health_and_safety, AppColors.warning, 'safety'),
    'general': (Icons.campaign, AppColors.textSecondary, 'general'),
  };

  static (IconData, Color) metaFor(String type) {
    final meta = _typeMeta[type] ?? _typeMeta['general']!;
    return (meta.$1, meta.$2);
  }

  String _typeLabel(AppLocalizations l) {
    switch (notice.type) {
      case 'urgent':
        return l.noticeTypeUrgent;
      case 'event':
        return l.noticeTypeEvent;
      case 'safety':
        return l.noticeTypeSafety;
      default:
        return l.noticeTypeGeneral;
    }
  }

  String _scopeLabel(AppLocalizations l) {
    switch (notice.scopeLevel) {
      case 'national':
        return l.noticeScopeNational;
      case 'district':
        return l.noticeScopeDistrict;
      case 'upazila':
        return l.noticeScopeUpazila;
      case 'union':
        return l.noticeScopeUnion;
      default:
        return notice.scopeLevel;
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final (icon, color) = metaFor(notice.type);
    final isUrgent = notice.isUrgent;
    final date = notice.startsAt ?? notice.createdAt;
    final dateText = date == null ? '' : DateFormat('d MMM, yyyy').format(date);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: isUrgent
                ? AppColors.primarySoft
                : Theme.of(context).colorScheme.surface,
            border: Border.all(
              color: isUrgent ? AppColors.danger : AppColors.border,
              width: isUrgent ? 0 : 1,
            ),
            borderRadius: BorderRadius.circular(12),
          ),
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (isUrgent)
                  Container(
                    width: 4,
                    margin: const EdgeInsets.only(right: 10),
                    decoration: BoxDecoration(
                      color: AppColors.danger,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(icon, size: 16, color: color),
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(
                              color: color.withOpacity(0.12),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              _typeLabel(l),
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: color,
                              ),
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            _scopeLabel(l),
                            style: const TextStyle(
                              fontSize: 11,
                              color: AppColors.textSecondary,
                            ),
                          ),
                          const Spacer(),
                          if (notice.isPinned)
                            const Icon(Icons.push_pin,
                                size: 14, color: AppColors.textSecondary),
                          if (showUnreadDot) ...[
                            const SizedBox(width: 6),
                            Container(
                              width: 8,
                              height: 8,
                              decoration: const BoxDecoration(
                                color: AppColors.primary,
                                shape: BoxShape.circle,
                              ),
                            ),
                          ],
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        notice.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        notice.body,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 13,
                          color: AppColors.textSecondary,
                        ),
                      ),
                      if (dateText.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          dateText,
                          style: const TextStyle(
                              fontSize: 11, color: AppColors.textSecondary),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
