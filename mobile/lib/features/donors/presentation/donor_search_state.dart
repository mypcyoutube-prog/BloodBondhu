/*
 * Pure search-form logic (no Flutter imports) so it is unit-testable.
 * Mirrors the backend query contract from Part 5:
 *  - cascade: selecting a district resets upazila + union
 *  - sadar toggles are mutually exclusive
 *  - searchReady requires blood group + district + upazila
 */
class DonorSearchState {
  const DonorSearchState({
    this.bloodGroup,
    this.districtId,
    this.upazilaId,
    this.unionId,
    this.districtSadar = false,
    this.upazilaSadar = false,
    this.onlyAvailable = true,
  });

  final String? bloodGroup;
  final int? districtId;
  final int? upazilaId;
  final int? unionId;
  final bool districtSadar;
  final bool upazilaSadar;
  final bool onlyAvailable;

  DonorSearchState copyWith({
    String? bloodGroup,
    bool clearBloodGroup = false,
    int? districtId,
    bool clearDistrict = false,
    int? upazilaId,
    bool clearUpazila = false,
    int? unionId,
    bool clearUnion = false,
    bool? districtSadar,
    bool? upazilaSadar,
    bool? onlyAvailable,
  }) {
    return DonorSearchState(
      bloodGroup: clearBloodGroup ? null : (bloodGroup ?? this.bloodGroup),
      districtId: clearDistrict ? null : (districtId ?? this.districtId),
      upazilaId: clearUpazila ? null : (upazilaId ?? this.upazilaId),
      unionId: clearUnion ? null : (unionId ?? this.unionId),
      districtSadar: districtSadar ?? this.districtSadar,
      upazilaSadar: upazilaSadar ?? this.upazilaSadar,
      onlyAvailable: onlyAvailable ?? this.onlyAvailable,
    );
  }

  DonorSearchState selectBloodGroup(String group) =>
      copyWith(bloodGroup: group);

  DonorSearchState selectDistrict(int id) => DonorSearchState(
        bloodGroup: bloodGroup,
        districtId: id,
        onlyAvailable: onlyAvailable,
      );

  DonorSearchState selectUpazila(int id) => DonorSearchState(
        bloodGroup: bloodGroup,
        districtId: districtId,
        upazilaId: id,
        districtSadar: districtSadar,
        onlyAvailable: onlyAvailable,
      );

  DonorSearchState selectUnion(int id) =>
      copyWith(unionId: id, districtSadar: districtSadar);

  DonorSearchState toggleDistrictSadar(bool value) => DonorSearchState(
        bloodGroup: bloodGroup,
        districtId: districtId,
        upazilaId: upazilaId,
        unionId: unionId,
        districtSadar: value,
        upazilaSadar: value ? false : upazilaSadar,
        onlyAvailable: onlyAvailable,
      );

  DonorSearchState toggleUpazilaSadar(bool value) => DonorSearchState(
        bloodGroup: bloodGroup,
        districtId: districtId,
        upazilaId: upazilaId,
        unionId: unionId,
        districtSadar: value ? false : districtSadar,
        upazilaSadar: value,
        onlyAvailable: onlyAvailable,
      );

  DonorSearchState toggleOnlyAvailable(bool value) =>
      copyWith(onlyAvailable: value);

  bool get searchReady =>
      bloodGroup != null && districtId != null && upazilaId != null;

  String? get sadarParam {
    if (districtSadar) return 'district';
    if (upazilaSadar) return 'upazila';
    return null;
  }
}
