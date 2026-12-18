import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/providers.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/bangla_numerals.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/blood_group_badge.dart';
import '../../../core/widgets/blood_group_selector.dart';
import '../../../core/widgets/primary_button.dart';
import '../../../core/widgets/skeleton_card.dart';
import '../../../core/widgets/state_views.dart';
import '../../../features/notifications/presentation/unread_bell.dart';
import '../../../features/session/session_controller.dart';
import '../../location/data/location_models.dart';
import '../../location/data/location_repository.dart';
import '../../location/presentation/location_picker_sheet.dart';
import '../data/donor_models.dart';
import '../data/donor_repository.dart';
import 'donor_search_state.dart';

class FindDonorScreen extends ConsumerStatefulWidget {
  const FindDonorScreen({super.key});

  @override
  ConsumerState<FindDonorScreen> createState() => _FindDonorScreenState();
}

class _FindDonorScreenState extends ConsumerState<FindDonorScreen> {
  DonorSearchState _state = const DonorSearchState();
  List<DonorSummary> _results = const [];
  DonorSearchMeta? _meta;
  bool _searching = false;
  bool _loadingMore = false;
  bool _error = false;
  int _page = 1;
  bool _hasMore = false;

  District? _district;
  Upazila? _upazila;
  UnionArea? _union;

  void _snack(String message) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  String _apiMessage(AppLocalizations l, Object e) {
    if (e is ApiException) return localizeErrorKey(l, errorKeyFromApi(e));
    return l.errorGeneric;
  }

  Future<void> _pickDistrict() async {
    final repo = ref.read(locationRepositoryProvider);
    final l = AppLocalizations.of(context)!;
    final result = await showLocationPicker<District>(
      context: context,
      title: l.selectDistrict,
      loader: repo.districts,
      nameOf: (d) => d.nameBn,
      nameEnOf: (d) => d.nameEn,
    );
    if (result == null) return;
    setState(() {
      _district = result;
      _upazila = null;
      _union = null;
      _state = _state.selectDistrict(result.id);
    });
  }

  Future<void> _pickUpazila() async {
    if (_district == null) return;
    final repo = ref.read(locationRepositoryProvider);
    final l = AppLocalizations.of(context)!;
    final result = await showLocationPicker<Upazila>(
      context: context,
      title: l.selectUpazila,
      loader: () => repo.upazilas(_district!.id),
      nameOf: (u) => u.nameBn,
      nameEnOf: (u) => u.nameEn,
    );
    if (result == null) return;
    setState(() {
      _upazila = result;
      _union = null;
      _state = _state.selectUpazila(result.id);
    });
  }

  Future<void> _pickUnion() async {
    if (_upazila == null) return;
    final repo = ref.read(locationRepositoryProvider);
    final l = AppLocalizations.of(context)!;
    final result = await showLocationPicker<UnionArea>(
      context: context,
      title: l.selectUnion,
      loader: () => repo.unions(_upazila!.id),
      nameOf: (u) => u.nameBn,
      nameEnOf: (u) => u.nameEn,
    );
    if (result == null) return;
    setState(() {
      _union = result;
      _state = _state.selectUnion(result.id);
    });
  }

  Future<void> _search() async {
    final l = AppLocalizations.of(context)!;
    if (!_state.searchReady) {
      _snack(l.errorLocationRequired);
      return;
    }
    setState(() {
      _searching = true;
      _error = false;
      _results = const [];
      _page = 1;
    });
    try {
      final result = await ref.read(donorRepositoryProvider).search(
            bloodGroup: _state.bloodGroup!,
            districtId: _state.districtId!,
            upazilaId: _state.wholeDistrict ? null : _state.upazilaId,
            unionId: _state.wholeDistrict ? null : _state.unionId,
            sadar: _state.sadarParam,
            available: false,
          );
      if (!mounted) return;
      setState(() {
        _results = result.items;
        _meta = result.meta;
        _hasMore = result.items.length < result.meta.total;
        _searching = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = true;
        _searching = false;
      });
    }
  }

  Future<void> _loadMore() async {
    if (_loadingMore || !_hasMore) return;
    setState(() => _loadingMore = true);
    try {
      final result = await ref.read(donorRepositoryProvider).search(
            bloodGroup: _state.bloodGroup!,
            districtId: _state.districtId!,
            upazilaId: _state.wholeDistrict ? null : _state.upazilaId,
            unionId: _state.wholeDistrict ? null : _state.unionId,
            sadar: _state.sadarParam,
            available: false,
            page: _page + 1,
          );
      if (!mounted) return;
      setState(() {
        _results = [..._results, ...result.items];
        _page += 1;
        _hasMore = _results.length < result.meta.total;
        _loadingMore = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingMore = false);
    }
  }

  Future<void> _callDonor(DonorSummary donor) async {
    final l = AppLocalizations.of(context)!;
    if (!ref.read(sessionProvider).isAuthenticated) {
      await context.push('/login');
      if (!mounted || !ref.read(sessionProvider).isAuthenticated) return;
    }
    _snack(l.callingEllipsis);
    try {
      final phone =
          await ref.read(donorRepositoryProvider).contactRequest(donor.id);
      final uri = Uri(scheme: 'tel', path: phone);
      if (await canLaunchUrl(uri)) await launchUrl(uri);
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final bangla = ref.watch(localeIsBanglaProvider);
    String areaLabel(dynamic row) =>
        bangla ? row.nameBn as String : row.nameEn as String;

    return Scaffold(
      appBar: AppBar(
        title: Text(l.findDonorTitle),
        actions: const [UnreadBell()],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _headerBlock(l),
          const SizedBox(height: 12),
          Text(l.bloodGroupLabel,
              style: Theme.of(context).textTheme.bodyMedium),
          const SizedBox(height: 8),
          BloodGroupSelector(
            selected: _state.bloodGroup,
            onSelected: (g) =>
                setState(() => _state = _state.selectBloodGroup(g)),
          ),
          const SizedBox(height: 12),
          _pickerTile(l.districtLabel,
              _district == null ? null : areaLabel(_district!), _pickDistrict),
          _pickerTile(l.upazilaLabel,
              _upazila == null ? null : areaLabel(_upazila!), _pickUpazila),
          _pickerTile(l.unionLabel, _union == null ? null : areaLabel(_union!),
              _pickUnion),
          const SizedBox(height: 8),
          FilterChip(
            label: Text(l.districtSadarOnly),
            selected: _state.districtSadar,
            onSelected: (v) =>
                setState(() => _state = _state.toggleDistrictSadar(v)),
          ),
          const SizedBox(width: 8),
          FilterChip(
            label: Text(l.upazilaSadarOnly),
            selected: _state.upazilaSadar,
            onSelected: (v) =>
                setState(() => _state = _state.toggleUpazilaSadar(v)),
          ),
          const SizedBox(width: 8),
          FilterChip(
            label: Text(l.wholeDistrictOnly),
            selected: _state.wholeDistrict,
            onSelected: (v) =>
                setState(() => _state = _state.toggleWholeDistrict(v)),
          ),
          const SizedBox(height: 8),
          PrimaryButton(
            label: l.searchDonors,
            loading: _searching,
            onPressed: _search,
            tone: PrimaryButtonTone.primary,
          ),
          const SizedBox(height: 12),
          if (_meta != null) _summaryBar(l, bangla),
          const SizedBox(height: 4),
          if (_error)
            ErrorState(message: l.errorNetwork, onRetry: _search)
          else if (_searching && _results.isEmpty)
            const SkeletonList(height: 88, count: 4)
          else if (_results.isEmpty && !_error && !_searching && _meta != null)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 24),
              child: Column(
                children: [
                  EmptyState(message: l.noDonors, icon: Icons.person_search),
                  TextButton(
                    onPressed: () {
                      final params = <String, String>{
                        if (_state.bloodGroup != null)
                          'blood': _state.bloodGroup!,
                        if (_district != null)
                          'district_id': '${_district!.id}',
                        if (_upazila != null) 'upazila_id': '${_upazila!.id}',
                        if (_union != null) 'union_id': '${_union!.id}',
                      };
                      final query = params.isEmpty
                          ? ''
                          : '?${Uri(queryParameters: params).query}';
                      context.push('/request-new$query');
                    },
                    child: Text(l.createRequestInstead),
                  ),
                ],
              ),
            ),
          ..._results.map(
            (donor) => Card(
              margin: const EdgeInsets.symmetric(vertical: 6),
              child: ListTile(
                onTap: () => context.push('/donors/${donor.id}'),
                leading: BloodGroupBadge(
                  group: donor.bloodGroup,
                  size: 44,
                  heroTag: BloodGroupBadge.tag('donor', donor.id),
                ),
                title: Row(
                  children: [
                    Flexible(
                      child: Text(donor.name,
                          maxLines: 1, overflow: TextOverflow.ellipsis),
                    ),
                    if (donor.isVerified) ...[
                      const SizedBox(width: 4),
                      const Icon(Icons.verified,
                          size: 16, color: AppColors.success),
                    ],
                  ],
                ),
                subtitle: Text(
                  [
                    if (bangla)
                      if (donor.area.unionBn != null) donor.area.unionBn!,
                    if (!bangla)
                      if (donor.area.unionEn != null) donor.area.unionEn!,
                    bangla ? donor.area.upazilaBn : donor.area.upazilaEn,
                    bangla ? donor.area.districtBn : donor.area.districtEn,
                  ].join(' > '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                trailing: OutlinedButton.icon(
                  onPressed: () => _callDonor(donor),
                  icon: const Icon(Icons.call, size: 18),
                  label: Text(l.call),
                ),
              ),
            ),
          ),
          if (_hasMore)
            TextButton(
              onPressed: _loadingMore ? null : _loadMore,
              child: Text(_loadingMore ? l.loading : l.next),
            ),
          const SizedBox(height: 8),
          _footerStrip(l),
        ],
      ),
    );
  }

  /// Screen 12 green header block: title + subtitle on the mint card.
  Widget _headerBlock(AppLocalizations l) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.primarySoft,
        borderRadius: BorderRadius.circular(AppColors.r16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l.findDonorTitle,
            style: const TextStyle(
              color: AppColors.primaryDark,
              fontSize: 20,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            l.findDonorSubtitle,
            style: const TextStyle(
                color: AppColors.textSecondary, fontSize: 12),
          ),
        ],
      ),
    );
  }

  /// Screen 12 mint summary bar: total donors + the matched count.
  Widget _summaryBar(AppLocalizations l, bool bangla) {
    final total = BanglaNumerals.count(_meta!.total, bangla);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: AppColors.mintSoft,
        borderRadius: BorderRadius.circular(AppColors.r12),
      ),
      child: Row(
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.donorTotalLabel,
                  style: const TextStyle(
                      color: AppColors.textSecondary, fontSize: 11)),
              Text('$total',
                  style: const TextStyle(
                      color: AppColors.primaryDark,
                      fontWeight: FontWeight.bold,
                      fontSize: 16)),
            ],
          ),
          const Spacer(),
          Flexible(
            child: Text(
              l.donorFoundForYou(total),
              textAlign: TextAlign.right,
              style: const TextStyle(
                  color: AppColors.primary, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }

  /// Screen 12 mint footer strip with the contact-reminder text.
  Widget _footerStrip(AppLocalizations l) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.mintSoft,
        borderRadius: BorderRadius.circular(AppColors.r12),
      ),
      child: Row(
        children: [
          const Icon(Icons.info, color: AppColors.primary, size: 20),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              l.donorSearchFooter,
              style:
                  const TextStyle(color: AppColors.primaryDark, fontSize: 11),
            ),
          ),
        ],
      ),
    );
  }

  Widget _pickerTile(
      String label, String? value, Future<void> Function() onTap) {
    return Card(
      margin: const EdgeInsets.symmetric(vertical: 4),
      child: ListTile(
        title: Text(label, style: Theme.of(context).textTheme.bodySmall),
        subtitle:
            Text(value ?? '-', style: Theme.of(context).textTheme.titleSmall),
        trailing: const Icon(Icons.keyboard_arrow_down),
        onTap: onTap,
      ),
    );
  }
}
