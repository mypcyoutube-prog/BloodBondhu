import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
import '../data/moderation_models.dart';
import '../data/moderation_providers.dart';

class AuditLogScreen extends ConsumerStatefulWidget {
  const AuditLogScreen({super.key});

  @override
  ConsumerState<AuditLogScreen> createState() => _AuditLogScreenState();
}

class _AuditLogScreenState extends ConsumerState<AuditLogScreen> {
  String? _actionFilter;
  List<AuditLog> _items = [];
  bool _loading = true;
  bool _error = false;

  static const _actions = <String>[
    'request.hide',
    'request.restore',
    'request.delete_requested',
    'user.verify',
    'user.suspend',
    'assignment.create',
    'assignment.remove',
    'broadcast.create',
    'event.create',
    'report.review',
  ];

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
      final result = await ref.read(moderationRepositoryProvider).auditLogs(
            action: _actionFilter,
            page: 1,
            limit: 50,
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

  IconData _iconFor(String action) {
    if (action.contains('hide')) return Icons.visibility_off;
    if (action.contains('restore')) return Icons.visibility;
    if (action.contains('delete')) return Icons.delete_outline;
    if (action.contains('verify')) return Icons.verified;
    if (action.contains('suspend')) return Icons.block;
    if (action.contains('assignment')) return Icons.badge;
    if (action.contains('broadcast')) return Icons.campaign;
    if (action.contains('event')) return Icons.event;
    if (action.contains('report')) return Icons.flag;
    return Icons.history;
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final groups = <String, List<AuditLog>>{};
    final dateFormat = DateFormat('yyyy-MM-dd');
    for (final item in _items) {
      final day = item.createdAt == null
          ? '-'
          : dateFormat
              .format(DateTime.tryParse(item.createdAt!) ?? DateTime.now());
      groups.putIfAbsent(day, () => []).add(item);
    }

    return Scaffold(
      appBar: AppBar(title: Text(l.auditTitle)),
      body: Column(
        children: [
          SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              children: [
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(l.all),
                    selected: _actionFilter == null,
                    onSelected: (_) {
                      setState(() => _actionFilter = null);
                      _load();
                    },
                  ),
                ),
                for (final action in _actions)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(action),
                      selected: _actionFilter == action,
                      onSelected: (selected) {
                        setState(
                            () => _actionFilter = selected ? action : null);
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
                                    icon: Icons.history),
                              ),
                            ])
                          : ListView(
                              padding: const EdgeInsets.all(12),
                              children: [
                                for (final entry in groups.entries) ...[
                                  Padding(
                                    padding:
                                        const EdgeInsets.symmetric(vertical: 6),
                                    child: Text(entry.key,
                                        style: Theme.of(context)
                                            .textTheme
                                            .titleSmall
                                            ?.copyWith(
                                                color: Colors.grey,
                                                fontWeight: FontWeight.bold)),
                                  ),
                                  for (final item in entry.value)
                                    ListTile(
                                      contentPadding: EdgeInsets.zero,
                                      leading: Icon(_iconFor(item.action)),
                                      title: Text(item.action),
                                      subtitle: item.details == null
                                          ? null
                                          : Text(
                                              item.details!.toString(),
                                              maxLines: 2,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                    ),
                                ],
                              ],
                            ),
            ),
          ),
        ],
      ),
    );
  }
}
