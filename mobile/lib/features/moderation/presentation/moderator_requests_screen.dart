import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
import '../data/moderation_models.dart';
import '../data/moderation_providers.dart';
import 'reason_sheet.dart';

class ModeratorRequestsScreen extends ConsumerStatefulWidget {
  const ModeratorRequestsScreen({super.key});

  @override
  ConsumerState<ModeratorRequestsScreen> createState() =>
      _ModeratorRequestsScreenState();
}

class _ModeratorRequestsScreenState
    extends ConsumerState<ModeratorRequestsScreen> {
  String _tab = 'all';
  List<AdminRequest> _items = [];
  bool _loading = false;
  bool _error = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  String? get _statusFilter {
    switch (_tab) {
      case 'hidden':
        return 'hidden';
      case 'delete_requested':
        return 'delete_requested';
      case 'active':
        return 'active';
      default:
        return null;
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = false;
    });
    try {
      final result = await ref.read(moderationRepositoryProvider).adminRequests(
            page: 1,
            limit: 30,
            status: _statusFilter,
            reportedOnly: _tab == 'reported',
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

  void _replaceItem(AdminRequest updated) {
    setState(() {
      _items = [
        for (final item in _items) if (item.id == updated.id) updated else item,
      ];
    });
  }

  AdminRequest _withStatus(AdminRequest item, String status) => AdminRequest(
        id: item.id,
        patientName: item.patientName,
        bloodGroup: item.bloodGroup,
        bagsNeeded: item.bagsNeeded,
        hospitalName: item.hospitalName,
        districtBn: item.districtBn,
        upazilaBn: item.upazilaBn,
        unionBn: item.unionBn,
        isUrgent: item.isUrgent,
        neededBy: item.neededBy,
        status: status,
        escalatedLevel: item.escalatedLevel,
        reportedCount: item.reportedCount,
        createdAt: item.createdAt,
      );

  Future<void> _hideWithUndo(AdminRequest item) async {
    final l = AppLocalizations.of(context)!;
    final reason = await showReasonSheet(context, l.actionHide);
    if (reason == null || !mounted) return;

    setState(() => _items = _items.where((e) => e.id != item.id).toList());
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(moderationRepositoryProvider).hideRequest(item.id, reason);
      messenger.showSnackBar(SnackBar(
        content: Text(l.requestHidden),
        action: SnackBarAction(
          label: l.undo,
          onPressed: () async {
            try {
              await ref
                  .read(moderationRepositoryProvider)
                  .restoreRequest(item.id);
              _load();
            } on ApiException {
              // The next refresh shows the server truth anyway.
            }
          },
        ),
      ));
    } on ApiException catch (e) {
      messenger.showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
      _load();
    }
  }

  Future<void> _restore(AdminRequest item) async {
    final l = AppLocalizations.of(context)!;
    try {
      await ref.read(moderationRepositoryProvider).restoreRequest(item.id);
      _replaceItem(_withStatus(item, 'active'));
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.actionDone)));
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  Future<void> _requestDelete(AdminRequest item) async {
    final l = AppLocalizations.of(context)!;
    final reason = await showReasonSheet(context, l.actionRequestDelete);
    if (reason == null || !mounted) return;
    try {
      await ref
          .read(moderationRepositoryProvider)
          .requestRequestDelete(item.id, reason);
      _replaceItem(_withStatus(item, 'delete_requested'));
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.approveOnWeb)));
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final tabs = {
      'all': l.all,
      'reported': l.tabReported,
      'hidden': l.tabHidden,
      'delete_requested': l.tabDeleteRequested,
    };

    return Scaffold(
      appBar: AppBar(title: Text(l.modRequestsTitle)),
      body: Column(
        children: [
          SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              children: [
                for (final entry in tabs.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(entry.value),
                      selected: _tab == entry.key,
                      onSelected: (_) {
                        setState(() => _tab = entry.key);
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
              child: _loading && _items.isEmpty
                  ? const Center(child: CircularProgressIndicator())
                  : _error && _items.isEmpty
                      ? ListView(children: [
                          SizedBox(
                            height: 400,
                            child: ErrorState(
                              message: l.errorNetwork,
                              onRetry: _load,
                            ),
                          ),
                        ])
                      : _items.isEmpty
                          ? ListView(children: [
                              SizedBox(
                                height: 400,
                                child: EmptyState(
                                  message: l.emptyGeneric,
                                  icon: Icons.list_alt,
                                ),
                              ),
                            ])
                          : ListView.separated(
                              padding: const EdgeInsets.all(12),
                              itemCount: _items.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: 8),
                              itemBuilder: (_, index) =>
                                  _RequestModerationCard(
                                item: _items[index],
                                onHide: () => _hideWithUndo(_items[index]),
                                onRestore: () => _restore(_items[index]),
                                onRequestDelete: () =>
                                    _requestDelete(_items[index]),
                              ),
                            ),
            ),
          ),
        ],
      ),
    );
  }
}

class _RequestModerationCard extends StatelessWidget {
  const _RequestModerationCard({
    required this.item,
    required this.onHide,
    required this.onRestore,
    required this.onRequestDelete,
  });

  final AdminRequest item;
  final VoidCallback onHide;
  final VoidCallback onRestore;
  final VoidCallback onRequestDelete;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(item.bloodGroup,
                    style: Theme.of(context)
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.bold)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    item.hospitalName ?? item.areaLabel,
                    style: Theme.of(context).textTheme.titleSmall,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                if (item.isUrgent)
                  const Padding(
                    padding: EdgeInsets.only(left: 4),
                    child: Icon(Icons.emergency,
                        color: Colors.redAccent, size: 18),
                  ),
              ],
            ),
            const SizedBox(height: 4),
            Text('${item.bagsNeeded} ${l.bagsLabel} · ${item.areaLabel}',
                style: Theme.of(context).textTheme.bodySmall),
            if (item.reportedCount > 0)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text('${l.tabReported}: ${item.reportedCount}',
                    style: const TextStyle(
                        color: Colors.redAccent, fontSize: 12)),
              ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 4,
              children: [
                if (item.status == 'hidden')
                  OutlinedButton(
                      onPressed: onRestore, child: Text(l.actionRestore))
                else
                  OutlinedButton(
                      onPressed: onHide, child: Text(l.actionHide)),
                if (item.status == 'delete_requested')
                  Text(l.approveOnWeb,
                      style:
                          const TextStyle(fontSize: 12, color: Colors.grey))
                else
                  OutlinedButton(
                      onPressed: onRequestDelete,
                      child: Text(l.actionRequestDelete)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
