import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'dart:convert';

import 'package:hive_flutter/hive_flutter.dart';

import '../../../core/network/dio_client.dart';
import 'location_models.dart';

/*
 * Location cascade repository. All three lists are cached in a Hive box for
 * 24h so the pickers work offline and open instantly.
 */
class LocationRepository {
  LocationRepository(this._client);

  final DioClient _client;
  Box? _box;

  static const _ttl = Duration(hours: 24);
  static const _boxName = 'locations';

  Future<Box> _openBox() async {
    if (!_isBoxOpen()) {
      _box = await Hive.openBox(_boxName);
    }
    return _box!;
  }

  bool _isBoxOpen() => _box != null && _box!.isOpen;

  Future<List<dynamic>> _fetchItems(String path) async {
    final data = await _client.request<PagedData>('GET', path);
    final items = ((data.data as Map)['items'] as List?) ?? const [];
    return items;
  }

  Future<List<District>> districts() async {
    final cached = await _loadCached('districts');
    if (cached != null) {
      return (cached as List)
          .map((e) => District.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    }
    final items = await _fetchItems('/locations/districts');
    final list = items
        .map((e) => District.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
    await _saveCached('districts', list.map((d) => d.toJson()).toList());
    return list;
  }

  Future<List<Upazila>> upazilas(int districtId) async {
    final cached = await _loadCached('upazilas_$districtId');
    if (cached != null) {
      return (cached as List)
          .map((e) => Upazila.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    }
    final items =
        await _fetchItems('/locations/districts/$districtId/upazilas');
    final list = items
        .map((e) => Upazila.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
    await _saveCached(
        'upazilas_$districtId', list.map((u) => u.toJson()).toList());
    return list;
  }

  Future<List<UnionArea>> unions(int upazilaId) async {
    final cached = await _loadCached('unions_$upazilaId');
    if (cached != null) {
      return (cached as List)
          .map((e) => UnionArea.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    }
    final items = await _fetchItems('/locations/upazilas/$upazilaId/unions');
    final list = items
        .map((e) => UnionArea.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
    await _saveCached(
        'unions_$upazilaId', list.map((u) => u.toJson()).toList());
    return list;
  }

  Future<dynamic> _loadCached(String key) async {
    try {
      final box = await _openBox();
      final raw = box.get(key) as Map?;
      if (raw == null) return null;
      final at =
          DateTime.tryParse(raw['at'] as String? ?? '') ?? DateTime(1970);
      if (DateTime.now().difference(at) > _ttl) return null;
      return jsonDecode(jsonEncode(raw['items']));
    } catch (_) {
      return null;
    }
  }

  Future<void> _saveCached(String key, List<Map<String, dynamic>> items) async {
    try {
      final box = await _openBox();
      await box
          .put(key, {'at': DateTime.now().toIso8601String(), 'items': items});
    } catch (_) {
      // Cache failures must never break the picker.
    }
  }
}

final locationRepositoryProvider = Provider<LocationRepository>((ref) {
  return LocationRepository(ref.watch(dioClientProvider));
});
