import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/utils/phone_utils.dart';
import '../../location/data/location_models.dart';
import '../../location/data/location_repository.dart';

class VolunteerScreen extends ConsumerStatefulWidget {
  const VolunteerScreen({super.key});

  @override
  ConsumerState<VolunteerScreen> createState() => _VolunteerScreenState();
}

class _VolunteerScreenState extends ConsumerState<VolunteerScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _messageController = TextEditingController();

  int? _districtId;
  int? _upazilaId;
  bool _busy = false;
  bool _sent = false;

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _messageController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = AppLocalizations.of(context)!;
    if (!_formKey.currentState!.validate()) return;
    setState(() => _busy = true);
    try {
      await ref.read(dioClientProvider).request<void>(
        'POST',
        '/public/volunteer',
        body: {
          'name': _nameController.text.trim(),
          'phone': PhoneUtils.toE164(_phoneController.text),
          if (_districtId != null) 'district_id': _districtId,
          if (_upazilaId != null) 'upazila_id': _upazilaId,
          if (_messageController.text.trim().isNotEmpty)
            'message': _messageController.text.trim(),
        },
      );
      if (!mounted) return;
      setState(() {
        _sent = true;
        _busy = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))),
      );
    } catch (_) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.volunteerError)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.volunteerTitle)),
      body: _sent
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.check_circle,
                        color: AppColors.success, size: 64),
                    const SizedBox(height: 16),
                    Text(l.volunteerSuccess,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.titleMedium),
                  ],
                ),
              ),
            )
          : Form(
              key: _formKey,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  TextFormField(
                    controller: _nameController,
                    decoration: InputDecoration(
                      labelText: l.nameLabel,
                      border: const OutlineInputBorder(),
                    ),
                    validator: (v) =>
                        (v ?? '').trim().length < 2 ? l.errorValidation : null,
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: _phoneController,
                    keyboardType: TextInputType.phone,
                    decoration: InputDecoration(
                      labelText: l.volunteerPhone,
                      hintText: '01XXXXXXXXX',
                      border: const OutlineInputBorder(),
                    ),
                    validator: (v) => !PhoneUtils.isValidBdMobile(v ?? '')
                        ? l.errorPhoneInvalid
                        : null,
                  ),
                  const SizedBox(height: 16),
                  _DistrictDropdown(
                    value: _districtId,
                    label: l.districtLabel,
                    onChanged: (v) => setState(() {
                      _districtId = v;
                      _upazilaId = null;
                    }),
                  ),
                  const SizedBox(height: 16),
                  if (_districtId != null)
                    _UpazilaDropdown(
                      districtId: _districtId!,
                      value: _upazilaId,
                      onChanged: (v) => setState(() => _upazilaId = v),
                    ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: _messageController,
                    maxLines: 4,
                    maxLength: 500,
                    decoration: InputDecoration(
                      labelText: l.volunteerMessage,
                      alignLabelWithHint: true,
                      border: const OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 24),
                  FilledButton(
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      minimumSize: const Size.fromHeight(52),
                    ),
                    onPressed: _busy ? null : _submit,
                    child: _busy
                        ? const SizedBox(
                            height: 22,
                            width: 22,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : Text(l.volunteerSubmit),
                  ),
                ],
              ),
            ),
    );
  }
}

class _DistrictDropdown extends ConsumerStatefulWidget {
  const _DistrictDropdown({
    required this.value,
    required this.label,
    required this.onChanged,
  });

  final int? value;
  final String label;
  final ValueChanged<int?> onChanged;

  @override
  ConsumerState<_DistrictDropdown> createState() => _DistrictDropdownState();
}

class _DistrictDropdownState extends ConsumerState<_DistrictDropdown> {
  Future<List<District>>? _future;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _future ??= ref.read(locationRepositoryProvider).districts();
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<District>>(
      future: _future,
      builder: (context, snap) {
        final items = List.of(snap.data ?? const <District>[]);
        items.sort((a, b) => a.nameBn.compareTo(b.nameBn));
        return DropdownButtonFormField<int>(
          initialValue: widget.value,
          isExpanded: true,
          decoration: InputDecoration(
            labelText: widget.label,
            border: const OutlineInputBorder(),
          ),
          items: [
            for (final d in items)
              DropdownMenuItem(
                value: d.id,
                child: Text(d.nameBn),
              ),
          ],
          onChanged: widget.onChanged,
        );
      },
    );
  }
}

class _UpazilaDropdown extends ConsumerStatefulWidget {
  const _UpazilaDropdown({
    required this.districtId,
    required this.value,
    required this.onChanged,
  });

  final int districtId;
  final int? value;
  final ValueChanged<int?> onChanged;

  @override
  ConsumerState<_UpazilaDropdown> createState() => _UpazilaDropdownState();
}

class _UpazilaDropdownState extends ConsumerState<_UpazilaDropdown> {
  Future<List<Upazila>>? _future;

  @override
  void initState() {
    super.initState();
    _future = Future(() async {
      final repo = ref.read(locationRepositoryProvider);
      final items = await repo.upazilas(widget.districtId);
      return items;
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return FutureBuilder<List<Upazila>>(
      future: _future,
      builder: (context, snap) {
        final items = List.of(snap.data ?? const <Upazila>[]);
        items.sort((a, b) => a.nameBn.compareTo(b.nameBn));
        return DropdownButtonFormField<int>(
          initialValue: widget.value,
          isExpanded: true,
          decoration: InputDecoration(
            labelText: l.upazilaLabel,
            border: const OutlineInputBorder(),
          ),
          items: [
            for (final u in items)
              DropdownMenuItem(
                value: u.id,
                child: Text(u.nameBn),
              ),
          ],
          onChanged: widget.onChanged,
        );
      },
    );
  }
}
