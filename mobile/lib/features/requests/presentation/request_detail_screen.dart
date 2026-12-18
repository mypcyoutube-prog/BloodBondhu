import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/date_utils.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/blood_group_selector.dart';
import '../../../core/widgets/state_views.dart';
import '../../location/data/location_models.dart';
import '../../location/data/location_repository.dart';
import '../../donors/data/donor_repository.dart';
import '../data/request_models.dart';
import '../data/request_repository.dart';
import 'request_card.dart';

class RequestDetailScreen extends ConsumerStatefulWidget {
  const RequestDetailScreen({super.key, required this.requestId});

  final int requestId;

  @override
  ConsumerState<RequestDetailScreen> createState() =>
      _RequestDetailScreenState();
}

class _RequestDetailScreenState extends ConsumerState<RequestDetailScreen> {
  BloodRequest? _request;
  List<RequestResponder> _responders = const [];
  bool _loading = true;
  bool _error = false;
  bool _respondedLocally = false;
  bool _busy = false;
  String _areaLabel = '';

  Future<void> _loadAreaLabel(BloodRequest request) async {
    try {
      final repo = ref.read(locationRepositoryProvider);
      final districts = await repo.districts();
      District? district;
      for (final d in districts) {
        if (d.id == request.area.districtId) district = d;
      }
      if (district == null) return;
      final upazilas = await repo.upazilas(request.area.districtId);
      Upazila? upazila;
      for (final u in upazilas) {
        if (u.id == request.area.upazilaId) upazila = u;
      }
      if (!mounted) return;
      setState(() {
        _areaLabel = [
          if (upazila != null) upazila.nameBn,
          if (district != null) district.nameBn,
        ].join(', ');
      });
    } catch (_) {
      // Area label is cosmetic; ignore lookup failures.
    }
  }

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
      final request =
          await ref.read(requestRepositoryProvider).detail(widget.requestId);
      List<RequestResponder> responders = const [];
      if (request.isMine) {
        try {
          responders =
              await ref.read(requestRepositoryProvider).responders(request.id);
        } on ApiException {
          responders = const [];
        }
      }
      if (!mounted) return;
      setState(() {
        _request = request;
        _responders = responders;
        _loading = false;
      });
      await _loadAreaLabel(request);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = true;
        _loading = false;
      });
    }
  }

  void _snack(String message) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  String _apiMessage(AppLocalizations l, Object e) {
    if (e is ApiException) return localizeErrorKey(l, errorKeyFromApi(e));
    return l.errorGeneric;
  }

  Future<void> _respond() async {
    final l = AppLocalizations.of(context)!;
    setState(() => _busy = true);
    try {
      await ref.read(requestRepositoryProvider).respond(widget.requestId);
      if (!mounted) return;
      setState(() => _respondedLocally = true);
      _snack(l.saved);
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _cancelRespond() async {
    final l = AppLocalizations.of(context)!;
    setState(() => _busy = true);
    try {
      await ref.read(requestRepositoryProvider).cancelRespond(widget.requestId);
      if (!mounted) return;
      setState(() => _respondedLocally = false);
      _snack(l.saved);
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _call() async {
    final l = AppLocalizations.of(context)!;
    _snack(l.callingEllipsis);
    try {
      final phone = await ref
          .read(requestRepositoryProvider)
          .contactPhone(widget.requestId);
      final uri = Uri(scheme: 'tel', path: phone);
      if (await canLaunchUrl(uri)) {
        await launchUrl(uri);
      } else if (mounted) {
        _snack(l.errorGeneric);
      }
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  Future<void> _share(AppLocalizations l, BloodRequest request) async {
    final text = l.shareRequestText(
      request.bloodGroup,
      request.bagsNeeded,
      request.hospitalName ?? '-',
      _areaLabel,
    );
    await Share.share(text);
  }

  Future<void> _report() async {
    final l = AppLocalizations.of(context)!;
    final reasonController = TextEditingController();
    final reason = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) => Padding(
        padding: EdgeInsets.only(
          left: 16,
          right: 16,
          top: 16,
          bottom: MediaQuery.of(sheetContext).viewInsets.bottom + 16,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(l.reportTitle,
                style: Theme.of(sheetContext).textTheme.titleMedium),
            const SizedBox(height: 12),
            TextField(
              controller: reasonController,
              maxLines: 3,
              maxLength: 500,
              decoration: InputDecoration(hintText: l.reportReason),
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: () => Navigator.of(sheetContext)
                    .pop(reasonController.text.trim()),
                child: Text(l.submit),
              ),
            ),
          ],
        ),
      ),
    );
    if (reason == null || reason.isEmpty) return;
    try {
      await ref
          .read(requestRepositoryProvider)
          .report(widget.requestId, reason);
      if (!mounted) return;
      _snack(l.reportSubmitted);
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  Future<void> _close() async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l.closeConfirmTitle),
        content: Text(l.closeConfirmBody),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(l.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(l.closeRequest),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await ref.read(requestRepositoryProvider).close(widget.requestId);
      await _load();
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  Future<void> _fulfill() async {
    final l = AppLocalizations.of(context)!;
    if (_responders.isEmpty) {
      _snack(l.noResponders);
      return;
    }
    final selected = <int>{};
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(l.selectResponders),
          content: SizedBox(
            width: double.maxFinite,
            child: ListView.builder(
              shrinkWrap: true,
              itemCount: _responders.length,
              itemBuilder: (context, index) {
                final responder = _responders[index];
                return CheckboxListTile(
                  value: selected.contains(responder.userId),
                  onChanged: (checked) => setDialogState(() {
                    if (checked == true) {
                      selected.add(responder.userId);
                    } else {
                      selected.remove(responder.userId);
                    }
                  }),
                  title: Text(responder.name),
                  subtitle: Text(responder.bloodGroup),
                );
              },
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: Text(l.cancel),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: Text(l.markFulfilled),
            ),
          ],
        ),
      ),
    );
    if (confirmed != true || selected.isEmpty) return;
    try {
      await ref
          .read(requestRepositoryProvider)
          .fulfill(widget.requestId, selected.toList());
      if (!mounted) return;
      _snack(l.fulfillSubmitted);
      await _load();
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final request = _request;

    return Scaffold(
      appBar: AppBar(title: Text(l.requestsInArea)),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error
              ? ErrorState(message: l.errorNetwork, onRetry: _load)
              : _buildBody(context, l, request!),
    );
  }

  Widget _buildBody(
      BuildContext context, AppLocalizations l, BloodRequest request) {
    final bangla = Localizations.localeOf(context).languageCode == 'bn';
    final neededBy = request.neededBy;
    final isOwner = request.isMine;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (request.status == 'hidden' || request.status == 'delete_requested')
          Container(
            padding: const EdgeInsets.all(12),
            margin: const EdgeInsets.only(bottom: 12),
            decoration: BoxDecoration(
              color: AppColors.warning.withOpacity(0.15),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              request.status == 'hidden'
                  ? l.statusHidden
                  : l.statusDeleteRequested,
              style: const TextStyle(color: AppColors.warning),
            ),
          ),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            BloodGroupChip(group: request.bloodGroup, size: 64),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    request.hospitalName ?? request.patientName ?? l.appTitle,
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      StatusChip(status: request.status),
                      if (request.isUrgent) ...[
                        const SizedBox(width: 8),
                        Text(l.urgentLabel,
                            style: const TextStyle(
                                color: AppColors.danger,
                                fontWeight: FontWeight.w600)),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _row(l.patientName, request.patientName ?? '-'),
                _row(l.bagsLabel, '${request.bagsNeeded}'),
                if (neededBy != null)
                  _row(
                      l.neededByDate,
                      AppDateUtils.formatDateTime(neededBy,
                          banglaLocale: bangla)),
                _row(l.areaFilter, _areaLabel.isEmpty ? '-' : _areaLabel),
                if (request.note != null && request.note!.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(l.noteLabel,
                      style: Theme.of(context).textTheme.bodySmall),
                  Text(request.note!),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        _actions(context, l, request),
        if (isOwner) ...[
          const SizedBox(height: 16),
          Text(l.responders, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 4),
          if (_responders.isEmpty)
            Text(l.noResponders, style: Theme.of(context).textTheme.bodySmall)
          else
            ..._responders.map((r) => ListTile(
                  key: ValueKey('responder-${r.userId}'),
                  leading: Hero(
                    tag: 'responder-${r.userId}',
                    child: BloodGroupChip(group: r.bloodGroup, size: 40),
                  ),
                  title: Text(r.name),
                  subtitle: Text(_responderStatus(l, r.status)),
                  trailing: IconButton(
                    icon: const Icon(Icons.call),
                    onPressed: () => _callResponder(r.userId),
                  ),
                )),
        ],
      ],
    );
  }

  Future<void> _callResponder(int userId) async {
    final l = AppLocalizations.of(context)!;
    _snack(l.callingEllipsis);
    try {
      final phone =
          await ref.read(donorRepositoryProvider).contactRequest(userId);
      final uri = Uri(scheme: 'tel', path: phone);
      if (await canLaunchUrl(uri)) await launchUrl(uri);
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  String _responderStatus(AppLocalizations l, String status) {
    switch (status) {
      case 'confirmed':
        return l.responderStatusConfirmed;
      case 'cancelled':
        return l.responderStatusCancelled;
      default:
        return l.responderStatusResponded;
    }
  }

  Widget _row(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 120,
            child: Text(label,
                style: const TextStyle(fontWeight: FontWeight.w600)),
          ),
          Expanded(child: Text(value)),
        ],
      ),
    );
  }

  Widget _actions(
      BuildContext context, AppLocalizations l, BloodRequest request) {
    final isActive = request.isActive;
    final isOwner = request.isMine;

    if (isOwner) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (isActive) ...[
            FilledButton.icon(
              onPressed: _busy ? null : _fulfill,
              icon: const Icon(Icons.check_circle),
              label: Text(l.markFulfilled),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: _busy ? null : _close,
              icon: const Icon(Icons.close),
              label: Text(l.closeRequest),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: () => context.push('/request-new?edit=${request.id}'),
              icon: const Icon(Icons.edit),
              label: Text(l.editRequest),
            ),
          ],
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (isActive)
          FilledButton.icon(
            onPressed:
                _busy ? null : (_respondedLocally ? _cancelRespond : _respond),
            icon:
                Icon(_respondedLocally ? Icons.undo : Icons.volunteer_activism),
            label: Text(_respondedLocally ? l.iWillComeCancel : l.iWillCome),
          ),
        if (isActive) const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: _busy ? null : _call,
          icon: const Icon(Icons.call),
          label: Text(l.call),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: () => _share(l, request),
          icon: const Icon(Icons.share),
          label: Text(l.share),
        ),
        const SizedBox(height: 8),
        TextButton.icon(
          onPressed: _busy ? null : _report,
          icon: const Icon(Icons.flag),
          label: Text(l.report),
        ),
      ],
    );
  }
}
