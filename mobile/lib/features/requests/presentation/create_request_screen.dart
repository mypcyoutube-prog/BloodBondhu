import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_card.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/blood_drop_logo.dart';
import '../../../core/widgets/blood_group_selector.dart';
import '../../../core/widgets/celebration.dart';
import '../../../core/widgets/primary_button.dart';
import '../../../core/widgets/state_views.dart';
import '../../location/data/location_models.dart';
import '../../location/data/location_repository.dart';
import '../../location/presentation/location_picker_sheet.dart';
import '../../session/session_controller.dart';
import '../data/request_models.dart';
import '../data/request_repository.dart';

class CreateRequestScreen extends ConsumerStatefulWidget {
  const CreateRequestScreen({
    super.key,
    this.urgent = false,
    this.editId,
    this.prefillBloodGroup,
    this.prefillDistrictId,
    this.prefillUpazilaId,
    this.prefillUnionId,
  });

  final bool urgent;
  final int? editId;

  /// Search-criteria prefill (Find Donor empty state sends these along).
  final String? prefillBloodGroup;
  final int? prefillDistrictId;
  final int? prefillUpazilaId;
  final int? prefillUnionId;

  @override
  ConsumerState<CreateRequestScreen> createState() =>
      _CreateRequestScreenState();
}

class _CreateRequestScreenState extends ConsumerState<CreateRequestScreen> {
  final _patientController = TextEditingController();
  final _hospitalController = TextEditingController();
  final _phoneController = TextEditingController();
  final _noteController = TextEditingController();

  String? _bloodGroup;
  int _bags = 1;
  District? _district;
  Upazila? _upazila;
  UnionArea? _union;
  bool _urgent = false;
  DateTime? _neededBy;
  bool _submitting = false;
  bool _review = false;
  bool _loadingEdit = false;
  BloodRequest? _editing;

  @override
  void initState() {
    super.initState();
    _urgent = widget.urgent;
    _bloodGroup = widget.prefillBloodGroup;
    final user = ref.read(sessionProvider).user;
    if (widget.prefillDistrictId != null) {
      _prefillArea(widget.prefillDistrictId, widget.prefillUpazilaId,
          widget.prefillUnionId);
    } else if (user != null) {
      _phoneController.text = PhoneUtils.sanitize(user.phone).isNotEmpty
          ? '0${PhoneUtils.sanitize(user.phone)}'
          : '';
      _prefillArea(user.districtId, user.upazilaId, user.unionId);
    }
    if (widget.editId != null) _loadForEdit();
  }

  Future<void> _prefillArea(
      int? districtId, int? upazilaId, int? unionId) async {
    if (districtId == null) return;
    try {
      final repo = ref.read(locationRepositoryProvider);
      final districts = await repo.districts();
      District? district;
      for (final d in districts) {
        if (d.id == districtId) district = d;
      }
      Upazila? upazila;
      if (upazilaId != null) {
        final upazilas = await repo.upazilas(districtId);
        for (final u in upazilas) {
          if (u.id == upazilaId) upazila = u;
        }
      }
      UnionArea? union;
      if (upazilaId != null && unionId != null) {
        final unions = await repo.unions(upazilaId);
        for (final u in unions) {
          if (u.id == unionId) union = u;
        }
      }
      if (!mounted) return;
      setState(() {
        _district = district;
        _upazila = upazila;
        _union = union;
      });
    } catch (_) {
      // Prefill is best-effort; the user can pick manually.
    }
  }

  Future<void> _loadForEdit() async {
    setState(() => _loadingEdit = true);
    try {
      final request =
          await ref.read(requestRepositoryProvider).detail(widget.editId!);
      if (!mounted) return;
      setState(() {
        _editing = request;
        _patientController.text = request.patientName ?? '';
        _hospitalController.text = request.hospitalName ?? '';
        _bloodGroup = request.bloodGroup;
        _bags = request.bagsNeeded;
        _urgent = request.isUrgent;
        _neededBy = request.neededBy;
        _noteController.text = request.note ?? '';
        _loadingEdit = false;
      });
      await _prefillArea(request.area.districtId, request.area.upazilaId,
          request.area.unionId);
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingEdit = false);
    }
  }

  @override
  void dispose() {
    _patientController.dispose();
    _hospitalController.dispose();
    _phoneController.dispose();
    _noteController.dispose();
    super.dispose();
  }

  void _snack(String message) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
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
    if (result == null || result.id == _district?.id) return;
    setState(() {
      _district = result;
      _upazila = null;
      _union = null;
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
    if (result == null || result.id == _upazila?.id) return;
    setState(() {
      _upazila = result;
      _union = null;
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
    setState(() => _union = result);
  }

  Future<void> _pickNeededBy() async {
    final now = DateTime.now();
    final base = _neededBy ?? now.add(const Duration(hours: 6));
    final date = await showDatePicker(
      context: context,
      initialDate: base,
      firstDate: now,
      lastDate: now.add(const Duration(days: 60)),
    );
    if (date == null || !mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(base),
    );
    if (time == null) return;
    setState(() {
      _neededBy =
          DateTime(date.year, date.month, date.day, time.hour, time.minute);
    });
  }

  bool get _formValid =>
      _bloodGroup != null &&
      _district != null &&
      _upazila != null &&
      _neededBy != null &&
      PhoneUtils.isValidBdMobile(_phoneController.text);

  Future<void> _submit() async {
    final l = AppLocalizations.of(context)!;
    if (!_formValid) {
      _snack(l.errorValidation);
      return;
    }
    if (_neededBy!.isBefore(DateTime.now())) {
      _snack(l.errorInvalidDate);
      return;
    }
    setState(() => _submitting = true);
    try {
      final repo = ref.read(requestRepositoryProvider);
      BloodRequest result;
      if (_editing != null) {
        result = await repo.update(
          _editing!.id,
          patientName: _patientController.text,
          hospitalName: _hospitalController.text,
          contactPhone: _phoneController.text,
          note: _noteController.text,
          isUrgent: _urgent,
          neededBy: _neededBy,
        );
      } else {
        result = await repo.create(
          patientName: _patientController.text,
          bloodGroup: _bloodGroup!,
          bags: _bags,
          hospitalName: _hospitalController.text,
          districtId: _district!.id,
          upazilaId: _upazila!.id,
          unionId: _union?.id,
          contactPhone: _phoneController.text,
          note: _noteController.text,
          isUrgent: _urgent,
          neededBy: _neededBy!,
        );
      }
      if (!mounted) return;
      setState(() => _submitting = false);
      await _celebrate(l);
      if (!mounted) return;
      context.pushReplacement('/requests/${result.id}');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      _snack(e.statusCode == 429
          ? l.errorTooManyRequests
          : localizeErrorKey(l, errorKeyFromApi(e)));
    } catch (_) {
      if (!mounted) return;
      setState(() => _submitting = false);
      _snack(l.errorGeneric);
    }
  }

  /// Success moment: Lottie drop (assets/lottie/request_created.json)
  /// with the built-in animated-drop fallback; skipped when the user
  /// disabled animations. Never blocks navigation for more than ~1.2 s.
  Future<void> _celebrate(AppLocalizations l) async {
    if (MediaQuery.of(context).disableAnimations) return;
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) {
        Future.delayed(const Duration(milliseconds: 1400), () {
          if (dialogContext.mounted && Navigator.of(dialogContext).canPop()) {
            Navigator.of(dialogContext).pop();
          }
        });
        return Center(
          child: PopScope(
            canPop: false,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const CelebrationLottie(
                  asset: 'assets/lottie/request_created.json',
                ),
                const SizedBox(height: 12),
                Text(
                  l.requestCreated,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final bangla = Localizations.localeOf(context).languageCode == 'bn';
    final formattedNeededBy = _neededBy == null
        ? null
        : AppDateUtilsShim.format(_neededBy!, banglaLocale: bangla);

    if (_loadingEdit) {
      return Scaffold(
        appBar: AppBar(title: Text(l.createRequestTitle)),
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(_editing != null
            ? l.editRequest
            : _review
                ? l.requestReviewTitle
                : l.createRequestTitle),
      ),
      body: _review
          ? _buildReview(context, l, bangla, formattedNeededBy)
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                AppTextField(
                  controller: _patientController,
                  label: l.patientName,
                ),
                const SizedBox(height: 12),
                Text(l.bloodGroupLabel,
                    style: Theme.of(context).textTheme.bodyMedium),
                const SizedBox(height: 8),
                BloodGroupSelector(
                  selected: _bloodGroup,
                  onSelected: (g) => setState(() => _bloodGroup = g),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Text(l.bagsLabel,
                        style: Theme.of(context).textTheme.bodyMedium),
                    const Spacer(),
                    IconButton(
                      onPressed:
                          _bags > 1 ? () => setState(() => _bags--) : null,
                      icon: const Icon(Icons.remove_circle_outline),
                    ),
                    Text('$_bags',
                        style: Theme.of(context).textTheme.titleMedium),
                    IconButton(
                      onPressed:
                          _bags < 10 ? () => setState(() => _bags++) : null,
                      icon: const Icon(Icons.add_circle_outline),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                AppTextField(
                  controller: _hospitalController,
                  label: l.hospitalName,
                ),
                const SizedBox(height: 12),
                _pickerTile(l.districtLabel, _district?.nameBn, _pickDistrict),
                _pickerTile(l.upazilaLabel, _upazila?.nameBn, _pickUpazila),
                _pickerTile(l.unionLabel, _union?.nameBn, _pickUnion),
                const SizedBox(height: 12),
                AppTextField(
                  controller: _phoneController,
                  label: l.contactPhone,
                  hint: l.phoneHint,
                  keyboardType: TextInputType.phone,
                ),
                const SizedBox(height: 12),
                _pickerTile(l.neededByDate, formattedNeededBy, _pickNeededBy),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(l.urgentOnly),
                  value: _urgent,
                  onChanged: (v) => setState(() => _urgent = v),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: _noteController,
                  maxLines: 3,
                  maxLength: 500,
                  decoration: InputDecoration(
                    labelText: l.noteLabel,
                    hintText: l.noteHint,
                  ),
                ),
                const SizedBox(height: 16),
                PrimaryButton(
                  label: l.next,
                  loading: false,
                  onPressed: _goToReview,
                ),
              ],
            ),
    );
  }

  void _goToReview() {
    final l = AppLocalizations.of(context)!;
    if (!_formValid) {
      _snack(l.errorValidation);
      return;
    }
    if (_neededBy!.isBefore(DateTime.now())) {
      _snack(l.errorInvalidDate);
      return;
    }
    setState(() => _review = true);
  }

  Widget _buildReview(
    BuildContext context,
    AppLocalizations l,
    bool bangla,
    String? formattedNeededBy,
  ) {
    String? areaName(dynamic row) => row == null
        ? null
        : (bangla ? row.nameBn as String : row.nameEn as String);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Center(child: BloodDropLogo(size: 56)),
        const SizedBox(height: 12),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  BloodGroupChip(group: _bloodGroup!, size: 48),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      '${_bags} ${l.bagsLabel}',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                  ),
                  if (_urgent)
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
              const Divider(height: 24),
              _reviewRow(
                  l.patientName,
                  _patientController.text.trim().isEmpty
                      ? null
                      : _patientController.text.trim()),
              _reviewRow(
                  l.hospitalName,
                  _hospitalController.text.trim().isEmpty
                      ? null
                      : _hospitalController.text.trim()),
              _reviewRow(l.districtLabel, areaName(_district)),
              _reviewRow(l.upazilaLabel, areaName(_upazila)),
              _reviewRow(l.unionLabel, areaName(_union)),
              _reviewRow(l.contactPhone, _phoneController.text.trim()),
              _reviewRow(l.neededByDate, formattedNeededBy),
              if (_noteController.text.trim().isNotEmpty)
                _reviewRow(l.noteLabel, _noteController.text.trim()),
            ],
          ),
        ),
        const SizedBox(height: 16),
        PrimaryButton(
          label: l.submitRequest,
          loading: _submitting,
          onPressed: _submit,
        ),
        const SizedBox(height: 4),
        Center(
          child: TextButton(
            onPressed:
                _submitting ? null : () => setState(() => _review = false),
            child: Text(l.back),
          ),
        ),
      ],
    );
  }

  Widget _reviewRow(String label, String? value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 110,
            child: Text(label, style: Theme.of(context).textTheme.bodySmall),
          ),
          Expanded(
            child: Text(
              value ?? '-',
              style: Theme.of(context).textTheme.titleSmall,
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

class AppDateUtilsShim {
  const AppDateUtilsShim._();

  static String format(DateTime date, {required bool banglaLocale}) {
    final two = (int v) => v.toString().padLeft(2, '0');
    final base =
        '${date.year}-${two(date.month)}-${two(date.day)} ${two(date.hour)}:${two(date.minute)}';
    if (!banglaLocale) return base;
    const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return base.splitMapJoin(
      '',
      onNonMatch: (ch) =>
          int.tryParse(ch) == null ? ch : bnDigits[int.parse(ch)],
    );
  }
}
