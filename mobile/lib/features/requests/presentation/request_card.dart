import 'package:flutter/material.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../../../core/widgets/blood_group_selector.dart';
import '../data/request_models.dart';

class RequestCard extends StatelessWidget {
  const RequestCard({
    super.key,
    required this.request,
    this.onTap,
    this.onRespond,
    this.onCall,
    this.onEdit,
    this.respondDisabledReason,
    this.heroContext,
  });

  final BloodRequest request;
  final VoidCallback? onTap;
  final VoidCallback? onRespond;
  final VoidCallback? onCall;
  final VoidCallback? onEdit;
  final String? respondDisabledReason;

  /*
   * Hero tags must be unique per LIST CONTEXT because the same request
   * can appear on several tabs at once (home carousel, my requests).
   * Pass a distinct heroContext (e.g. 'mine') per list; without it no
   * Hero is emitted, which is always safe.
   */
  final String? heroContext;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  BloodGroupChip(
                    group: request.bloodGroup,
                    size: 52,
                    heroTag: heroContext == null
                        ? null
                        : 'request-$heroContext-${request.id}',
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                request.hospitalName ??
                                    request.patientName ??
                                    l.appTitle,
                                style: theme.textTheme.titleMedium,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            if (request.isUrgent)
                              Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: AppColors.urgent,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.emergency,
                                        size: 13, color: Colors.white),
                                    const SizedBox(width: 4),
                                    Text(
                                      l.urgentLabel,
                                      style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 12,
                                          fontWeight: FontWeight.w600),
                                    ),
                                  ],
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _subtitle(l),
                          style: theme.textTheme.bodySmall,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  StatusChip(status: request.status),
                  const SizedBox(width: 8),
                  Expanded(child: _timeLeft(context)),
                  if (onEdit != null)
                    TextButton(onPressed: onEdit, child: Text(l.editRequest)),
                ],
              ),
              if (onRespond != null || onCall != null) ...[
                const SizedBox(height: 8),
                Row(
                  children: [
                    if (onRespond != null)
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed:
                              respondDisabledReason == null ? onRespond : null,
                          icon: const Icon(Icons.volunteer_activism, size: 18),
                          label: Text(
                            respondDisabledReason ?? l.iWillCome,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                    if (onRespond != null && onCall != null)
                      const SizedBox(width: 8),
                    if (onCall != null)
                      OutlinedButton.icon(
                        onPressed: onCall,
                        icon: const Icon(Icons.call, size: 18),
                        label: Text(l.call),
                      ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  String _subtitle(AppLocalizations l) {
    final bagsText = '${request.bagsNeeded} ${l.bagsLabel}';
    return [
      bagsText,
      if (request.hospitalName != null) request.hospitalName!,
    ].join(' · ');
  }

  Widget _timeLeft(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final neededBy = request.neededBy;
    if (neededBy == null) return const SizedBox.shrink();
    final diff = neededBy.difference(DateTime.now());
    String text;
    if (diff.isNegative) {
      text = l.overdue;
    } else if (diff.inHours < 48) {
      text = l.timeLeftHours(diff.inHours);
    } else {
      text = l.timeLeftDays(diff.inDays);
    }
    return Text(
      text,
      style: Theme.of(context).textTheme.bodySmall?.copyWith(
            color: diff.isNegative ? AppColors.danger : null,
          ),
    );
  }
}

class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    String label;
    Color color;
    switch (status) {
      case 'fulfilled':
        label = l.statusFulfilled;
        color = AppColors.success;
      case 'closed':
        label = l.statusClosed;
        color = AppColors.info;
      case 'hidden':
        label = l.statusHidden;
        color = AppColors.warning;
      case 'delete_requested':
        label = l.statusDeleteRequested;
        color = AppColors.warning;
      default:
        label = l.statusActive;
        color = AppColors.danger;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.withOpacity(0.15),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        label,
        style: TextStyle(
            color: color, fontSize: 12, fontWeight: FontWeight.w600),
      ),
    );
  }
}
