import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
import '../../location/data/location_models.dart';
import '../../location/data/location_repository.dart';
import '../../location/presentation/location_picker_sheet.dart';
import '../data/moderation_models.dart';
import '../data/moderation_providers.dart';

class EventsScreen extends ConsumerStatefulWidget {
  const EventsScreen({super.key});

  @override
  ConsumerState<EventsScreen> createState() => _EventsScreenState();
}

class _EventsScreenState extends ConsumerState<EventsScreen> {
  List<EventItem> _items = [];
  bool _loading = true;
  bool _error = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = false;
    });
    try {
      final result = await ref
          .read(moderationRepositoryProvider)
          .events(page: 1, limit: 30);
      if (!mounted) return;
      setState(() {
        _items = result.items;
        _loading = false;
      });
    } on ApiException {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = true;
      });
    }
  }

  Future<void> _interested(EventItem event) async {
    final l = AppLocalizations.of(context)!;
    try {
      await ref.read(moderationRepositoryProvider).markInterested(event.id);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.interestedAction)));
      _load();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  String _typeLabel(AppLocalizations l, String? type) {
    if (type == 'awareness') return l.typeAwareness;
    return l.typeBloodCamp;
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final can = ref.watch(canProvider);

    return Scaffold(
      appBar: AppBar(title: Text(l.eventsTitle)),
      floatingActionButton: can('createEvent')
          ? FloatingActionButton.extended(
              onPressed: () async {
                await _showCreateSheet();
                _load();
              },
              icon: const Icon(Icons.add),
              label: Text(l.createEvent),
            )
          : null,
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error
                ? ListView(children: [
                    SizedBox(
                      height: 400,
                      child:
                          ErrorState(message: l.errorNetwork, onRetry: _load),
                    ),
                  ])
                : _items.isEmpty
                    ? ListView(children: [
                        SizedBox(
                          height: 400,
                          child: EmptyState(
                              message: l.emptyGeneric, icon: Icons.event),
                        ),
                      ])
                    : ListView.separated(
                        padding: const EdgeInsets.all(12),
                        itemCount: _items.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 8),
                        itemBuilder: (_, index) {
                          final event = _items[index];
                          return Card(
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Text(event.titleBn,
                                            style: Theme.of(context)
                                                .textTheme
                                                .titleSmall),
                                      ),
                                      Container(
                                        padding: const EdgeInsets.symmetric(
                                            horizontal: 8, vertical: 2),
                                        decoration: BoxDecoration(
                                          color:
                                              Colors.blueGrey.withOpacity(0.12),
                                          borderRadius:
                                              BorderRadius.circular(12),
                                        ),
                                        child: Text(
                                            _typeLabel(l, event.eventType),
                                            style:
                                                const TextStyle(fontSize: 12)),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    [
                                      if (event.venue != null &&
                                          event.venue!.isNotEmpty)
                                        event.venue!,
                                      if (event.upazilaBn != null)
                                        event.upazilaBn!,
                                      if (event.districtBn != null)
                                        event.districtBn!,
                                    ].join(' · '),
                                    style:
                                        Theme.of(context).textTheme.bodySmall,
                                  ),
                                  if (event.startsAt != null)
                                    Text(event.startsAt!,
                                        style: Theme.of(context)
                                            .textTheme
                                            .bodySmall),
                                  const SizedBox(height: 8),
                                  Row(
                                    children: [
                                      OutlinedButton(
                                        onPressed: () => _interested(event),
                                        child: Text(l.interestedAction),
                                      ),
                                      const SizedBox(width: 8),
                                      Text(
                                          l.eventsInterestedCount(
                                              event.interestCount),
                                          style: Theme.of(context)
                                              .textTheme
                                              .bodySmall),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
      ),
    );
  }

  Future<void> _showCreateSheet() async {
    final l = AppLocalizations.of(context)!;
    final titleBn = TextEditingController();
    final titleEn = TextEditingController();
    final description = TextEditingController();
    final venue = TextEditingController();
    District? district;
    Upazila? upazila;
    String eventType = 'blood_camp';
    DateTime? startsAt;

    final created = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (sheetContext, setSheetState) {
            return Padding(
              padding: EdgeInsets.only(
                left: 16,
                right: 16,
                top: 16,
                bottom: MediaQuery.of(sheetContext).viewInsets.bottom + 16,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextField(
                      controller: titleBn,
                      decoration: InputDecoration(
                        labelText: l.eventTitleBnLabel,
                        border: const OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: titleEn,
                      decoration: InputDecoration(
                        labelText: l.eventTitleEnLabel,
                        border: const OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: description,
                      maxLines: 2,
                      decoration: InputDecoration(
                        labelText: l.eventDescription,
                        border: const OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: venue,
                      decoration: InputDecoration(
                        labelText: l.venueLabel,
                        border: const OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      children: [
                        ChoiceChip(
                          label: Text(l.typeBloodCamp),
                          selected: eventType == 'blood_camp',
                          onSelected: (_) =>
                              setSheetState(() => eventType = 'blood_camp'),
                        ),
                        ChoiceChip(
                          label: Text(l.typeAwareness),
                          selected: eventType == 'awareness',
                          onSelected: (_) =>
                              setSheetState(() => eventType = 'awareness'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    OutlinedButton(
                      onPressed: () async {
                        final repo = ref.read(locationRepositoryProvider);
                        final picked = await showLocationPicker<District>(
                          context: sheetContext,
                          title: l.selectDistrict,
                          loader: repo.districts,
                          nameOf: (d) => d.nameBn,
                          nameEnOf: (d) => d.nameEn,
                        );
                        if (picked != null) {
                          setSheetState(() {
                            district = picked;
                            upazila = null;
                          });
                        }
                      },
                      child: Text(district == null
                          ? l.selectDistrict
                          : district!.nameBn),
                    ),
                    if (district != null)
                      OutlinedButton(
                        onPressed: () async {
                          final repo = ref.read(locationRepositoryProvider);
                          final picked = await showLocationPicker<Upazila>(
                            context: sheetContext,
                            title: l.selectUpazila,
                            loader: () => repo.upazilas(district!.id),
                            nameOf: (u) => u.nameBn,
                            nameEnOf: (u) => u.nameEn,
                          );
                          if (picked != null) {
                            setSheetState(() => upazila = picked);
                          }
                        },
                        child: Text(upazila == null
                            ? l.selectUpazila
                            : upazila!.nameBn),
                      ),
                    const SizedBox(height: 8),
                    OutlinedButton(
                      onPressed: () async {
                        final now = DateTime.now();
                        final picked = await showDatePicker(
                          context: sheetContext,
                          initialDate: now.add(const Duration(days: 1)),
                          firstDate: now,
                          lastDate: now.add(const Duration(days: 365)),
                        );
                        if (picked != null) {
                          setSheetState(() => startsAt = picked);
                        }
                      },
                      child: Text(startsAt == null
                          ? l.startsAtLabel
                          : startsAt!.toIso8601String().substring(0, 10)),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: () async {
                        if (titleBn.text.trim().isEmpty ||
                            startsAt == null ||
                            district == null ||
                            upazila == null) {
                          return;
                        }
                        try {
                          await ref
                              .read(moderationRepositoryProvider)
                              .createEvent(
                                titleBn: titleBn.text.trim(),
                                titleEn: titleEn.text.trim(),
                                description: description.text.trim(),
                                eventType: eventType,
                                venue: venue.text.trim(),
                                districtId: district!.id,
                                upazilaId: upazila!.id,
                                startsAt: startsAt!,
                              );
                          if (!sheetContext.mounted) return;
                          Navigator.of(sheetContext).pop(true);
                        } on ApiException catch (e) {
                          if (!sheetContext.mounted) return;
                          ScaffoldMessenger.of(sheetContext).showSnackBar(
                              SnackBar(
                                  content: Text(localizeErrorKey(
                                      l, errorKeyFromApi(e)))));
                        }
                      },
                      child: Text(l.submit),
                    ),
                    const SizedBox(height: 8),
                    Text(l.eventPendingNote,
                        style: Theme.of(sheetContext).textTheme.bodySmall,
                        textAlign: TextAlign.center),
                  ],
                ),
              ),
            );
          },
        );
      },
    );

    if (created == true && mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.eventCreated)));
    }
  }
}
