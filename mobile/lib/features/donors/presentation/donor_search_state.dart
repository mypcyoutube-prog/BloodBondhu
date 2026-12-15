/*
 * Pure search-form logic (no Flutter imports) so it is unit-testable.
 * Mirrors the backend query contract from Part 5:
 *  - cascade: selecting a district resets upazila + union
 *  - sadar toggles are independent; whole-district ignores upazila/union
 *  - searchReady requires blood group + district
 */
class DonorSearchState {
  const DonorSearchState({
    this.bloodGroup,
    this.districtId,
    this.upazilaId,
    this.unionId,
    this.districtSadar = false,
    this.upazilaSadar = false,
    this.wholeDistrict = false,
  });

  final String? bloodGroup;
  final int? districtId;
  final int? upazilaId;
  final int? unionId;
  final bool districtSadar;
  final bool upazilaSadar;
  final bool wholeDistrict;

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
    bool? wholeDistrict,
  }) {
    return DonorSearchState(
      bloodGroup: clearBloodGroup ? null : (bloodGroup ?? this.bloodGroup),
      districtId: clearDistrict ? null : (districtId ?? this.districtId),
      upazilaId: clearUpazila ? null : (upazilaId ?? this.upazilaId),
      unionId: clearUnion ? null : (unionId ?? this.unionId),
      districtSadar: districtSadar ?? this.districtSadar,
      upazilaSadar: upazilaSadar ?? this.upazilaSadar,
      wholeDistrict: wholeDistrict ?? this.wholeDistrict,
    );
  }

  DonorSearchState selectBloodGroup(String group) =>
      copyWith(bloodGroup: group);

  DonorSearchState selectDistrict(int id) => DonorSearchState(
        bloodGroup: bloodGroup,
        districtId: id,
        districtSadar: districtSadar,
      );

  DonorSearchState selectUpazila(int id) => DonorSearchState(
        bloodGroup: bloodGroup,
        districtId: districtId,
        upazilaId: id,
        districtSadar: districtSadar,
        upazilaSadar: upazilaSadar,
      );

  DonorSearchState selectUnion(int id) =>
      copyWith(unionId: id);

  DonorSearchState toggleDistrictSadar(bool value) =>
      copyWith(districtSadar: value);

  DonorSearchState toggleUpazilaSadar(bool value) =>
      copyWith(upazilaSadar: value);

  DonorSearchState toggleWholeDistrict(bool value) => DonorSearchState(
        bloodGroup: bloodGroup,
        districtId: districtId,
        districtSadar: districtSadar,
        wholeDistrict: value,
      );

  bool get searchReady => bloodGroup != null && districtId != null;

  String? get sadarParam {
    if (upazilaSadar) return 'upazila';
    if (districtSadar) return 'district';
    return null;
  }
}
