import 'package:flutter/material.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/widgets/state_views.dart';

/*
 * Searchable modal bottom sheet used for the district -> upazila -> union
 * cascade. Parent changes always reset the child selection (handled by the
 * caller's form state).
 */
class LocationPickerSheet<T> extends StatefulWidget {
  const LocationPickerSheet({
    super.key,
    required this.title,
    required this.loader,
    required this.nameOf,
    this.nameEnOf,
  });

  final String title;
  final Future<List<T>> Function() loader;
  final String Function(T item) nameOf;
  final String? Function(T item)? nameEnOf;

  @override
  State<LocationPickerSheet<T>> createState() => _LocationPickerSheetState<T>();
}

class _LocationPickerSheetState<T> extends State<LocationPickerSheet<T>> {
  final _controller = TextEditingController();
  List<T> _items = const [];
  List<T> _filtered = const [];
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _failed = false;
    });
    try {
      final items = List.of(await widget.loader());
      // Show locations sorted by the displayed language's alphabet.
      items.sort((a, b) => widget.nameOf(a).compareTo(widget.nameOf(b)));
      if (!mounted) return;
      setState(() {
        _items = items;
        _filtered = items;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _loading = false;
      });
    }
  }

  void _applyFilter(String query) {
    final q = query.trim().toLowerCase();
    setState(() {
      _filtered = q.isEmpty
          ? _items
          : _items.where((item) {
              final bn = widget.nameOf(item).toLowerCase();
              final en = widget.nameEnOf?.call(item)?.toLowerCase() ?? '';
              return bn.contains(q) || en.contains(q);
            }).toList();
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.of(context).viewInsets.bottom,
        ),
        child: SizedBox(
          height: MediaQuery.of(context).size.height * 0.7,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(widget.title,
                          style: Theme.of(context).textTheme.titleMedium),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close),
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: TextField(
                  controller: _controller,
                  onChanged: _applyFilter,
                  decoration: InputDecoration(
                    hintText: l10n.search,
                    prefixIcon: const Icon(Icons.search),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Expanded(
                child: _loading
                    ? const Center(child: CircularProgressIndicator())
                    : _failed
                        ? ErrorState(
                            message: l10n.errorNetwork,
                            onRetry: _load,
                          )
                        : _filtered.isEmpty
                            ? EmptyState(message: l10n.emptyGeneric)
                            : ListView.builder(
                                itemCount: _filtered.length,
                                itemBuilder: (context, index) {
                                  final item = _filtered[index];
                                  return ListTile(
                                    title: Text(widget.nameOf(item)),
                                    subtitle: widget.nameEnOf == null
                                        ? null
                                        : Text(
                                            widget.nameEnOf!(item) ?? ''),
                                    onTap: () =>
                                        Navigator.of(context).pop(item),
                                  );
                                },
                              ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<T?> showLocationPicker<T>({
  required BuildContext context,
  required String title,
  required Future<List<T>> Function() loader,
  required String Function(T item) nameOf,
  String? Function(T item)? nameEnOf,
}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
    ),
    builder: (_) => LocationPickerSheet<T>(
      title: title,
      loader: loader,
      nameOf: nameOf,
      nameEnOf: nameEnOf,
    ),
  );
}
