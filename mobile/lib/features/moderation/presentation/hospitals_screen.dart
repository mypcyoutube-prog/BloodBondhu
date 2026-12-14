import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
import '../../location/data/location_models.dart';
import '../../location/data/location_repository.dart';
import '../../location/presentation/location_picker_sheet.dart';
import '../data/moderation_models.dart';
import '../data/moderation_providers.dart';
import 'reason_sheet.dart';

class HospitalsScreen extends ConsumerStatefulWidget {
  const HospitalsScreen({super.key});

  @override
  ConsumerState<HospitalsScreen> createState() => _HospitalsScreenState();
}

class _HospitalsScreenState extends ConsumerState<HospitalsScreen> {
  final _search = TextEditingController();
  String? _type;
  List<HospitalItem> _items = [];
  bool _loading = true;
  bool _error = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = false;
    });
    try {
      final result =
          await ref.read(moderationRepositoryProvider).hospitals(
                type: _type,
                q: _search.text.trim(),
                page: 1,
                limit: 30,
              );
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

  Future<void> _call(HospitalItem hospital) async {
    if (hospital.phone == null || hospital.phone!.isEmpty) return;
    final uri = Uri(scheme: 'tel', path: hospital.phone);
    try {
      await launchUrl(uri);
    } catch (_) {
      // Dialer not available on this device.
    }
  }

  Future<void> _openMap(HospitalItem hospital) async {
    final link = hospital.mapLink;
    if (link == null || link.isEmpty) return;
    final uri = Uri.tryParse(link);
    if (uri == null) return;
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      // No map app / browser available.
    }
  }

  Future<void> _submitCorrection(HospitalItem hospital) async {
    final l = AppLocalizations.of(context)!;
    final reason = await showReasonSheet(context, l.submitCorrection);
    if (reason == null || !mounted) return;
    try {
      await ref
          .read(moderationRepositoryProvider)
          .reportHospital(hospital.id, reason);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.correctionSent)));
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  String _typeLabel(AppLocalizations l, String type) {
    switch (type) {
      case 'blood_bank':
        return l.typeBloodBank;
      case 'clinic':
        return l.typeClinic;
      default:
        return l.typeHospital;
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final can = ref.watch(canProvider);
    final canManage = can('manageHospital');

    return Scaffold(
      appBar: AppBar(title: Text(l.hospitalsTitle)),
      floatingActionButton: canManage
          ? FloatingActionButton.extended(
              onPressed: () => _showEditSheet(null),
              icon: const Icon(Icons.add),
              label: Text(l.addHospitalEntry),
            )
          : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              controller: _search,
              decoration: InputDecoration(
                prefixIcon: const Icon(Icons.search),
                hintText: l.search,
                border: const OutlineInputBorder(),
                isDense: true,
              ),
              onSubmitted: (_) => _load(),
            ),
          ),
          SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              children: [
                for (final entry in {
                  'hospital': l.typeHospital,
                  'blood_bank': l.typeBloodBank,
                  'clinic': l.typeClinic,
                }.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(entry.value),
                      selected: _type == entry.key,
                      onSelected: (selected) {
                        setState(() => _type = selected ? entry.key : null);
                        _load();
                      },
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _load,
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _error
                      ? ListView(children: [
                          SizedBox(
                            height: 400,
                            child: ErrorState(
                                message: l.errorNetwork, onRetry: _load),
                          ),
                        ])
                      : _items.isEmpty
                          ? ListView(children: [
                              SizedBox(
                                height: 400,
                                child: EmptyState(
                                    message: l.emptyGeneric,
                                    icon: Icons.local_hospital),
                              ),
                            ])
                          : ListView.separated(
                              padding: const EdgeInsets.all(12),
                              itemCount: _items.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: 8),
                              itemBuilder: (_, index) {
                                final hospital = _items[index];
                                return Card(
                                  child: ListTile(
                                    title: Text(hospital.nameBn),
                                    subtitle: Text(
                                      '${_typeLabel(l, hospital.type)}'
                                      '${hospital.upazilaBn != null ? ' · ${hospital.upazilaBn}' : ''}'
                                      '${hospital.address != null && hospital.address!.isNotEmpty ? '\n${hospital.address}' : ''}',
                                    ),
                                    isThreeLine:
                                        hospital.address != null &&
                                            hospital.address!.isNotEmpty,
                                    onTap: () => showModalBottomSheet<void>(
                                      context: context,
                                      builder: (sheetContext) => Padding(
                                        padding: const EdgeInsets.all(16),
                                        child: Column(
                                          mainAxisSize: MainAxisSize.min,
                                          crossAxisAlignment:
                                              CrossAxisAlignment.stretch,
                                          children: [
                                            Text(hospital.nameBn,
                                                style: Theme.of(sheetContext)
                                                    .textTheme
                                                    .titleMedium),
                                            const SizedBox(height: 12),
                                            if (hospital.phone != null &&
                                                hospital.phone!.isNotEmpty)
                                              OutlinedButton.icon(
                                                icon: const Icon(Icons.call),
                                                label: Text(l.call),
                                                onPressed: () {
                                                  Navigator.of(sheetContext)
                                                      .pop();
                                                  _call(hospital);
                                                },
                                              ),
                                            if (hospital.mapLink != null &&
                                                hospital.mapLink!.isNotEmpty)
                                              OutlinedButton.icon(
                                                icon:
                                                    const Icon(Icons.map),
                                                label: Text(l.openMap),
                                                onPressed: () {
                                                  Navigator.of(sheetContext)
                                                      .pop();
                                                  _openMap(hospital);
                                                },
                                              ),
                                            OutlinedButton.icon(
                                              icon: const Icon(
                                                  Icons.edit_note),
                                              label:
                                                  Text(l.submitCorrection),
                                              onPressed: () {
                                                Navigator.of(sheetContext)
                                                    .pop();
                                                _submitCorrection(hospital);
                                              },
                                            ),
                                            if (canManage)
                                              OutlinedButton.icon(
                                                icon: const Icon(Icons.edit),
                                                label: Text(l.edit),
                                                onPressed: () {
                                                  Navigator.of(sheetContext)
                                                      .pop();
                                                  _showEditSheet(hospital);
                                                },
                                              ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                );
                              },
                            ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _showEditSheet(HospitalItem? existing) async {
    final l = AppLocalizations.of(context)!;
    final nameBn = TextEditingController(text: existing?.nameBn ?? '');
    final phone = TextEditingController(text: existing?.phone ?? '');
    final address = TextEditingController(text: existing?.address ?? '');
    final mapLink = TextEditingController(text: existing?.mapLink ?? '');
    String type = existing?.type ?? 'hospital';
    Upazila? upazila;

    await showModalBottomSheet<void>(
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
                      controller: nameBn,
                      decoration: InputDecoration(
                        labelText: l.hospitalNameLabel,
                        border: const OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final entry in {
                          'hospital': l.typeHospital,
                          'blood_bank': l.typeBloodBank,
                          'clinic': l.typeClinic,
                        }.entries)
                          ChoiceChip(
                            label: Text(entry.value),
                            selected: type == entry.key,
                            onSelected: (_) =>
                                setSheetState(() => type = entry.key),
                          ),
                      ],
                    ),
                    if (existing == null)
                      OutlinedButton(
                        onPressed: () async {
                          final roleSnapshot = ref.read(myActiveRoleProvider);
                          if (roleSnapshot?.scopeId == null) return;
                          final repo = ref.read(locationRepositoryProvider);
                          final picked = await showLocationPicker<Upazila>(
                            context: sheetContext,
                            title: l.selectUpazila,
                            loader: () => repo.upazilas(roleSnapshot!.scopeId!),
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
                    TextField(
                      controller: phone,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: l.hospitalPhoneLabel,
                        border: const OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: address,
                      decoration: InputDecoration(
                        labelText: l.hospitalAddressLabel,
                        border: const OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: mapLink,
                      decoration: InputDecoration(
                        labelText: l.mapLinkLabel,
                        border: const OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: () async {
                        if (nameBn.text.trim().isEmpty) return;
                        try {
                          final repo = ref.read(moderationRepositoryProvider);
                          if (existing == null) {
                            final roleSnapshot =
                                ref.read(myActiveRoleProvider);
                            if (roleSnapshot == null ||
                                roleSnapshot.scopeType != 'district' ||
                                roleSnapshot.scopeId == null ||
                                upazila == null) {
                              return;
                            }
                            await repo.createHospital(
                              nameBn: nameBn.text.trim(),
                              type: type,
                              districtId: roleSnapshot.scopeId!,
                              upazilaId: upazila!.id,
                              phone: phone.text.trim(),
                              address: address.text.trim(),
                              mapLink: mapLink.text.trim(),
                            );
                          } else {
                            await repo.updateHospital(
                              existing.id,
                              nameBn: nameBn.text.trim(),
                              type: type,
                              phone: phone.text.trim(),
                              address: address.text.trim(),
                              mapLink: mapLink.text.trim(),
                            );
                          }
                          if (!sheetContext.mounted) return;
                          Navigator.of(sheetContext).pop();
                          _load();
                        } on ApiException catch (e) {
                          if (!sheetContext.mounted) return;
                          ScaffoldMessenger.of(sheetContext).showSnackBar(
                            SnackBar(
                                content:
                                    Text(localizeErrorKey(l, errorKeyFromApi(e)))),
                          );
                        }
                      },
                      child: Text(l.submit),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }
}
