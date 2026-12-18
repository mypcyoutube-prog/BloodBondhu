import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
import '../data/moderation_models.dart';
import '../data/moderation_providers.dart';
import '../domain/permissions.dart';

class BroadcastScreen extends ConsumerStatefulWidget {
  const BroadcastScreen({super.key});

  @override
  ConsumerState<BroadcastScreen> createState() => _BroadcastScreenState();
}

class _BroadcastScreenState extends ConsumerState<BroadcastScreen> {
  final _title = TextEditingController();
  final _body = TextEditingController();
  String _audience = 'union';
  String? _bloodGroup;
  List<BroadcastItem> _history = [];
  bool _sending = false;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    final roleSnapshot = ref.read(myActiveRoleProvider);
    final audiences =
        RolePermissions.broadcastAudiences(roleSnapshot?.role ?? '');
    if (audiences.isNotEmpty) _audience = audiences.first;
    _loadHistory();
  }

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final result = await ref
          .read(moderationRepositoryProvider)
          .broadcasts(page: 1, limit: 30);
      if (!mounted) return;
      setState(() {
        _history = result.items;
        _loading = false;
      });
    } on ApiException {
      if (!mounted) return;
      setState(() => _loading = false);
    }
  }

  Future<void> _send() async {
    final l = AppLocalizations.of(context)!;
    if (_title.text.trim().isEmpty || _body.text.trim().isEmpty) return;
    setState(() => _sending = true);
    try {
      final roleSnapshot = ref.read(myActiveRoleProvider);
      await ref.read(moderationRepositoryProvider).createBroadcast(
            title: _title.text.trim(),
            body: _body.text.trim(),
            scopeType: _audience,
            scopeId: _audience == 'country' ? null : roleSnapshot?.scopeId,
            bloodGroup: _bloodGroup,
          );
      if (!mounted) return;
      setState(() {
        _sending = false;
        _title.clear();
        _body.clear();
      });
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.needsApprovalNote)));
      _loadHistory();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _sending = false);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  String _audienceLabel(AppLocalizations l, String value) {
    switch (value) {
      case 'country':
        return l.audienceCountry;
      case 'district':
        return l.audienceDistrict;
      case 'upazila':
        return l.audienceUpazila;
      default:
        return l.audienceUnion;
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final roleSnapshot = ref.watch(myActiveRoleProvider);
    final audiences =
        RolePermissions.broadcastAudiences(roleSnapshot?.role ?? '');

    return Scaffold(
      appBar: AppBar(title: Text(l.broadcastTitle)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(l.composeBroadcast,
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 12),
          TextField(
            controller: _title,
            maxLength: 100,
            decoration: InputDecoration(
              labelText: l.broadcastTitleLabel,
              border: const OutlineInputBorder(),
              counterText: '',
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _body,
            maxLength: 500,
            maxLines: 4,
            decoration: InputDecoration(
              labelText: l.broadcastBodyLabel,
              border: const OutlineInputBorder(),
              counterText: '${_body.text.length}/500',
            ),
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: 12),
          Text(l.audienceLabel, style: Theme.of(context).textTheme.bodySmall),
          Wrap(
            spacing: 8,
            children: [
              for (final audience in audiences)
                ChoiceChip(
                  label: Text(_audienceLabel(l, audience)),
                  selected: _audience == audience,
                  onSelected: (_) => setState(() => _audience = audience),
                ),
            ],
          ),
          const SizedBox(height: 8),
          Text(l.bloodGroupLabel, style: Theme.of(context).textTheme.bodySmall),
          Wrap(
            spacing: 8,
            children: [
              ChoiceChip(
                label: Text(l.all),
                selected: _bloodGroup == null,
                onSelected: (_) => setState(() => _bloodGroup = null),
              ),
              for (final group in bloodGroupNames)
                ChoiceChip(
                  label: Text(group),
                  selected: _bloodGroup == group,
                  onSelected: (_) => setState(() => _bloodGroup = group),
                ),
            ],
          ),
          const SizedBox(height: 12),
          if (_title.text.trim().isNotEmpty &&
              _body.text.trim().isNotEmpty) ...[
            Text(l.previewLabel, style: Theme.of(context).textTheme.bodySmall),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(_title.text.trim(),
                        style: const TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 4),
                    Text(_body.text.trim()),
                  ],
                ),
              ),
            ),
          ],
          const SizedBox(height: 8),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Row(
                children: [
                  const Icon(Icons.hourglass_top,
                      size: 18, color: Colors.orange),
                  const SizedBox(width: 8),
                  Expanded(
                      child: Text(l.needsApprovalNote,
                          style: Theme.of(context).textTheme.bodySmall)),
                ],
              ),
            ),
          ),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: _sending ? null : _send,
            child: _sending
                ? const SizedBox(
                    height: 20,
                    width: 20,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : Text(l.submit),
          ),
          const SizedBox(height: 24),
          Text(l.broadcastHistory,
              style: Theme.of(context).textTheme.titleMedium),
          if (_loading)
            const Center(
                child: Padding(
              padding: EdgeInsets.all(24),
              child: CircularProgressIndicator(),
            ))
          else if (_history.isEmpty)
            EmptyState(message: l.emptyGeneric, icon: Icons.campaign)
          else
            for (final item in _history)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(item.title),
                subtitle: Text(item.body,
                    maxLines: 2, overflow: TextOverflow.ellipsis),
                trailing: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    _BroadcastStatus(status: item.status),
                    if (item.recipientCount > 0)
                      Text(l.recipientsCount(item.recipientCount),
                          style: Theme.of(context).textTheme.bodySmall),
                  ],
                ),
              ),
        ],
      ),
    );
  }
}

class _BroadcastStatus extends StatelessWidget {
  const _BroadcastStatus({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final (label, color) = switch (status) {
      'sent' => (l.statusActive, Colors.green),
      'approved' => (l.statusApproved, Colors.green),
      'rejected' => (l.assignmentRejected, Colors.red),
      'pending' => (l.pendingAppointment, Colors.orange),
      _ => (status, Colors.grey),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.withOpacity(0.12),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(label, style: TextStyle(color: color, fontSize: 12)),
    );
  }
}

const bloodGroupNames = <String>[
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];
