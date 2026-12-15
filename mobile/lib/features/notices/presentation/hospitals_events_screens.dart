import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../../../core/widgets/state_views.dart';
import '../data/notice_models.dart';
import 'notices_providers.dart';
import 'notices_screen.dart' show dateLabel;

/// User-facing hospital / blood bank list with a type filter.
class HospitalsListScreen extends ConsumerStatefulWidget {
  const HospitalsListScreen({super.key});

  @override
  ConsumerState<HospitalsListScreen> createState() => _HospitalsListScreenState();
}

class _HospitalsListScreenState extends ConsumerState<HospitalsListScreen> {
  String? _type;

  Map<String?, String> _typeLabels(AppLocalizations l) => {
        null: l.all,
        'hospital': l.hospitalTypeHospital,
        'blood_bank': l.hospitalTypeBloodBank,
        'clinic': l.hospitalTypeClinic,
      };

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final state = ref.watch(hospitalsListProvider(_type));
    final notifier = ref.read(hospitalsListProvider(_type).notifier);

    return Scaffold(
      appBar: AppBar(title: Text(l.hospitalsTitle)),
      body: Column(
        children: [
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              children: [
                for (final entry in _typeLabels(l).entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: FilterChip(
                      label: Text(entry.value),
                      selected: _type == entry.key,
                      onSelected: (_) => setState(() => _type = entry.key),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => notifier.refresh(),
              child: state.loading && state.items.isEmpty
                  ? ListView(
                      children: const [ShimmerLoader(height: 72, count: 6)],
                    )
                  : state.error && state.items.isEmpty
                      ? ListView(children: [
                          SizedBox(
                            height: MediaQuery.of(context).size.height * 0.6,
                            child: ErrorState(message: l.errorNetwork, onRetry: notifier.refresh),
                          ),
                        ])
                      : state.items.isEmpty
                          ? ListView(children: [
                              SizedBox(
                                height: MediaQuery.of(context).size.height * 0.6,
                                child: EmptyState(
                                  message: l.hospitalsEmpty,
                                  icon: Icons.local_hospital_outlined,
                                ),
                              ),
                            ])
                          : NotificationListener<ScrollEndNotification>(
                              onNotification: (n) {
                                if (n.metrics.extentAfter < 200) notifier.loadMore();
                                return false;
                              },
                              child: ListView.separated(
                                padding: const EdgeInsets.all(12),
                                itemCount: state.items.length + (state.loadingMore ? 1 : 0),
                                separatorBuilder: (_, __) => const SizedBox(height: 8),
                                itemBuilder: (context, index) {
                                  if (index >= state.items.length) {
                                    return const Center(
                                      child: Padding(
                                        padding: EdgeInsets.all(12),
                                        child: CircularProgressIndicator(strokeWidth: 2),
                                      ),
                                    );
                                  }
                                  final h = state.items[index];
                                  return _HospitalTile(hospital: h);
                                },
                              ),
                            ),
            ),
          ),
        ],
      ),
    );
  }
}

class _HospitalTile extends StatelessWidget {
  const _HospitalTile({required this.hospital});

  final HospitalSummary hospital;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final name = hospital.nameBn.isNotEmpty ? hospital.nameBn : hospital.nameEn;
    final typeLabel = switch (hospital.type) {
      'blood_bank' => l.hospitalTypeBloodBank,
      'clinic' => l.hospitalTypeClinic,
      _ => l.hospitalTypeHospital,
    };
    final area = [
      hospital.upazilaBn,
      hospital.districtBn,
    ].whereType<String>().where((s) => s.isNotEmpty).join(', ');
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
                Text(
                  area.isNotEmpty ? '$area · $typeLabel' : typeLabel,
                  style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                ),
                if (hospital.address?.isNotEmpty == true)
                  Text(
                    hospital.address!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                  ),
              ],
            ),
          ),
          TextButton.icon(
            icon: const Icon(Icons.call, size: 16),
            label: Text(l.call),
            onPressed: hospital.phone?.isNotEmpty == true
                ? () => launchUrl(Uri.parse('tel:${hospital.phone}'))
                : null,
          ),
        ],
      ),
    );
  }
}

/// Upcoming events list.
class EventsListScreen extends ConsumerWidget {
  const EventsListScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final state = ref.watch(eventsListProvider(null));
    final notifier = ref.read(eventsListProvider(null).notifier);

    return Scaffold(
      appBar: AppBar(title: Text(l.eventsTitle)),
      body: RefreshIndicator(
        onRefresh: () => notifier.refresh(),
        child: state.loading && state.items.isEmpty
            ? ListView(children: const [ShimmerLoader(height: 96, count: 4)])
            : state.error && state.items.isEmpty
                ? ListView(children: [
                    SizedBox(
                      height: MediaQuery.of(context).size.height * 0.6,
                      child: ErrorState(message: l.errorNetwork, onRetry: notifier.refresh),
                    ),
                  ])
                : state.items.isEmpty
                    ? ListView(children: [
                        SizedBox(
                          height: MediaQuery.of(context).size.height * 0.6,
                          child: EmptyState(
                            message: l.eventsEmpty,
                            icon: Icons.event_busy,
                          ),
                        ),
                      ])
                    : NotificationListener<ScrollEndNotification>(
                        onNotification: (n) {
                          if (n.metrics.extentAfter < 200) notifier.loadMore();
                          return false;
                        },
                        child: ListView.separated(
                          padding: const EdgeInsets.all(12),
                          itemCount: state.items.length + (state.loadingMore ? 1 : 0),
                          separatorBuilder: (_, __) => const SizedBox(height: 8),
                          itemBuilder: (context, index) {
                            if (index >= state.items.length) {
                              return const Center(
                                child: Padding(
                                  padding: EdgeInsets.all(12),
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                ),
                              );
                            }
                            final e = state.items[index];
                            return _EventTile(event: e);
                          },
                        ),
                      ),
      ),
    );
  }
}

class _EventTile extends StatelessWidget {
  const _EventTile({required this.event});

  final EventSummary event;

  Future<void> _addToCalendar() async {
    final start = event.startsAt;
    if (start == null) return;
    final end = event.endsAt ?? start.add(const Duration(hours: 2));
    String two(int n) => n.toString().padLeft(2, '0');
    final fmt = (DateTime d) =>
        '${d.year}${two(d.month)}${two(d.day)}T${two(d.hour)}${two(d.minute)}00';
    final url = Uri.parse(
      'https://calendar.google.com/calendar/render?action=TEMPLATE'
      '&text=${Uri.encodeComponent(event.titleBn)}'
      '&dates=${fmt(start.toLocal())}/${fmt(end.toLocal())}'
      '${(event.venue?.isNotEmpty ?? false) ? '&location=${Uri.encodeComponent(event.venue!)}' : ''}',
    );
    if (await canLaunchUrl(url)) {
      await launchUrl(url, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final start = event.startsAt;
    final dateText = start == null ? '' : dateLabel(start, bangla: l.localeName == 'bn');
    final area = [
      event.upazilaBn,
      event.districtBn,
    ].whereType<String>().where((s) => s.isNotEmpty).join(', ');
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        border: Border.all(color: AppColors.border),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            padding: const EdgeInsets.symmetric(vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.primarySoft,
              borderRadius: BorderRadius.circular(8),
            ),
            child: Column(
              children: [
                Text(
                  start == null ? '' : '${start.toLocal().day}',
                  style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.primary),
                ),
                Text(
                  dateText.split(' ').length > 1 ? dateText.split(' ')[1] : '',
                  style: const TextStyle(fontSize: 11, color: AppColors.primary),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  event.titleBn,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 2),
                Text(
                  [
                    if (event.venue?.isNotEmpty ?? false) event.venue!,
                    if (area.isNotEmpty) area,
                  ].join(' · '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                ),
                if (event.interestCount > 0)
                  Text(
                    l.eventsInterested(event.interestCount),
                    style: const TextStyle(fontSize: 12, color: AppColors.primary),
                  ),
              ],
            ),
          ),
          TextButton(
            onPressed: _addToCalendar,
            child: Text(l.eventsAddCalendar),
          ),
        ],
      ),
    );
  }
}
