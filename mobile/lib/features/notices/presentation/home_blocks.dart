import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../../../core/widgets/state_views.dart';
import '../data/notice_models.dart';
import 'notice_card.dart';
import 'notices_providers.dart';
import 'notices_screen.dart' show dateLabel, scopeLabel;

Widget _blockHeader(BuildContext context, String title, VoidCallback? onSeeAll, String? seeAllLabel) {
  final l = AppLocalizations.of(context)!;
  return Padding(
    padding: const EdgeInsets.fromLTRB(16, 0, 8, 8),
    child: Row(
      children: [
        Expanded(
          child: Text(
            title,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
        ),
        if (onSeeAll != null)
          TextButton(
            onPressed: onSeeAll,
            child: Text(seeAllLabel ?? l.homeSeeAll),
          ),
      ],
    ),
  );
}

/* ---------------------------- notice board block --------------------------- */

class HomeNoticesBlock extends ConsumerWidget {
  const HomeNoticesBlock({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final async = ref.watch(homeNoticesProvider);
    final unread = ref.watch(unreadNoticesProvider).value ?? 0;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _blockHeader(context, l.noticeBoardTitle, () => context.push('/notices')),
        async.when(
          loading: () => const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: ShimmerLoader(height: 96, count: 2),
          ),
          error: (_, __) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: ErrorState(
              message: l.errorNetwork,
              onRetry: () => ref.invalidate(homeNoticesProvider),
            ),
          ),
          data: (data) {
            if (data.items.isEmpty) {
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    border: Border.all(color: AppColors.border),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    l.noticesEmpty,
                    style: const TextStyle(color: AppColors.textSecondary),
                  ),
                ),
              );
            }
            return Column(
              children: [
                for (final notice in data.items)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                    child: NoticeCard(
                      notice: notice,
                      showUnreadDot: unread > 0,
                      onTap: () => context.push('/notices/${notice.id}'),
                    ),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}

/* ------------------------- nearby hospitals block -------------------------- */

class HomeHospitalsBlock extends ConsumerWidget {
  const HomeHospitalsBlock({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final async = ref.watch(homeHospitalsProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _blockHeader(context, l.hospitalsNearbyTitle, () => context.push('/hospitals')),
        async.when(
          loading: () => const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: ShimmerLoader(height: 72, count: 2),
          ),
          error: (_, __) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: ErrorState(
              message: l.errorNetwork,
              onRetry: () => ref.invalidate(homeHospitalsProvider),
            ),
          ),
          data: (data) {
            if (data.items.isEmpty) {
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: EmptyState(message: l.hospitalsEmpty, icon: Icons.local_hospital_outlined),
              );
            }
            return Column(
              children: [
                for (final hospital in data.items)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                    child: _HospitalCard(hospital: hospital),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}

class _HospitalCard extends StatelessWidget {
  const _HospitalCard({required this.hospital});

  final HospitalSummary hospital;

  String get _typeLabel {
    switch (hospital.type) {
      case 'blood_bank':
        return 'রক্তব্যাংক';
      case 'clinic':
        return 'ক্লিনিক';
      default:
        return 'হাসপাতাল';
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final name = hospital.nameBn.isNotEmpty ? hospital.nameBn : hospital.nameEn;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        border: Border.all(color: AppColors.border),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          const Icon(Icons.local_hospital_outlined, color: AppColors.primary),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, maxLines: 1, overflow: TextOverflow.ellipsis),
                const SizedBox(height: 2),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: AppColors.info.withOpacity(0.10),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    _typeLabel,
                    style: const TextStyle(fontSize: 11, color: AppColors.info),
                  ),
                ),
                if (hospital.address?.isNotEmpty == true)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      hospital.address!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Column(
            children: [
              TextButton.icon(
                icon: const Icon(Icons.call, size: 16),
                label: Text(l.call),
                onPressed: hospital.phone?.isNotEmpty == true
                    ? () => launchUrl(Uri.parse('tel:${hospital.phone}'))
                    : null,
              ),
              if (hospital.mapLink?.isNotEmpty == true)
                TextButton.icon(
                  icon: const Icon(Icons.map_outlined, size: 16),
                  label: Text(l.map),
                  onPressed: () => launchUrl(
                    Uri.parse(hospital.mapLink!),
                    mode: LaunchMode.externalApplication,
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

/* --------------------------- upcoming events block ------------------------- */

class HomeEventsBlock extends ConsumerWidget {
  const HomeEventsBlock({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final async = ref.watch(homeEventsProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _blockHeader(context, l.eventsUpcomingTitle, () => context.push('/events')),
        async.when(
          loading: () => const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: ShimmerLoader(height: 96, count: 2),
          ),
          error: (_, __) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: ErrorState(
              message: l.errorNetwork,
              onRetry: () => ref.invalidate(homeEventsProvider),
            ),
          ),
          data: (data) {
            if (data.items.isEmpty) {
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: EmptyState(message: l.eventsEmpty, icon: Icons.event_busy),
              );
            }
            return SizedBox(
              height: 108,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: data.items.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (context, index) {
                  final event = data.items[index];
                  return _EventCard(event: event);
                },
              ),
            );
          },
        ),
      ],
    );
  }
}

class _EventCard extends StatelessWidget {
  const _EventCard({required this.event});

  final EventSummary event;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final start = event.startsAt;
    return Container(
      width: 220,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        border: Border.all(color: AppColors.border),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            padding: const EdgeInsets.symmetric(vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.primarySoft,
              borderRadius: BorderRadius.circular(8),
            ),
            child: Column(
              children: [
                Text(
                  start == null ? '—' : '${start.toLocal().day}',
                  style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.primary),
                ),
                Text(
                  start == null ? '' : dateLabel(start).split(' ').elementAtOrNull(1) ?? '',
                  style: const TextStyle(fontSize: 11, color: AppColors.primary),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  event.titleBn,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                ),
                const SizedBox(height: 2),
                Text(
                  event.venue ?? '',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                ),
                const Spacer(),
                Text(
                  l.details,
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppColors.primary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
