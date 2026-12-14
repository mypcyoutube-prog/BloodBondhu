import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
import '../data/moderation_models.dart';
import '../data/moderation_providers.dart';

class ModeratorReportsScreen extends ConsumerStatefulWidget {
  const ModeratorReportsScreen({super.key});

  @override
  ConsumerState<ModeratorReportsScreen> createState() =>
      _ModeratorReportsScreenState();
}

class _ModeratorReportsScreenState
    extends ConsumerState<ModeratorReportsScreen> {
  String _status = 'pending';
  List<ReportItem> _items = [];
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
          .reports(status: _status, page: 1, limit: 30);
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

  Future<void> _review(ReportItem report) async {
    final l = AppLocalizations.of(context)!;
    final action = await showDialog<String>(
      context: context,
      builder: (dialogContext) => SimpleDialog(
        title: Text(l.modReportsTitle),
        children: [
          SimpleDialogOption(
            onPressed: () => Navigator.of(dialogContext).pop('dismiss'),
            child: Text(l.reviewActionDismiss),
          ),
          if (report.targetType == 'blood_request')
            SimpleDialogOption(
              onPressed: () => Navigator.of(dialogContext).pop('hide_request'),
              child: Text(l.reviewActionHideRequest),
            ),
          if (report.targetType == 'user')
            SimpleDialogOption(
              onPressed: () => Navigator.of(dialogContext).pop('suspend_user'),
              child: Text(l.reviewActionSuspendUser),
            ),
          SimpleDialogOption(
            onPressed: () => Navigator.of(dialogContext).pop('escalate'),
            child: Text(l.reviewActionEscalate),
          ),
        ],
      ),
    );
    if (action == null || !mounted) return;

    try {
      await ref.read(moderationRepositoryProvider).reviewReport(
            report.id,
            action: action,
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.reportReviewed)));
      _load();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return Scaffold(
      appBar: AppBar(title: Text(l.modReportsTitle)),
      body: Column(
        children: [
          SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              children: [
                for (final entry in {
                  'pending': l.tabReported,
                  'reviewed': l.reportReviewed,
                }.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(entry.value),
                      selected: _status == entry.key,
                      onSelected: (_) {
                        setState(() => _status = entry.key);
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
                                    message: l.emptyGeneric, icon: Icons.flag),
                              ),
                            ])
                          : ListView.separated(
                              padding: const EdgeInsets.all(12),
                              itemCount: _items.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: 8),
                              itemBuilder: (_, index) {
                                final report = _items[index];
                                return Card(
                                  child: ListTile(
                                    title: Text(report.reason),
                                    subtitle: Text(
                                        '${report.targetType} #${report.targetId}'),
                                    trailing: OutlinedButton(
                                      onPressed: () => _review(report),
                                      child: Text(l.reportReviewed),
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
}
