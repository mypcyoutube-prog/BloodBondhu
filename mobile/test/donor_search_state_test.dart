import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/features/donors/presentation/donor_search_state.dart';

void main() {
  group('DonorSearchState cascade', () {
    test('selecting a district resets upazila and union', () {
      var state = const DonorSearchState(
        bloodGroup: 'O+',
        districtId: 1,
        upazilaId: 2,
        unionId: 3,
      );
      state = state.selectDistrict(9);
      expect(state.districtId, 9);
      expect(state.upazilaId, isNull);
      expect(state.unionId, isNull);
      expect(state.bloodGroup, 'O+');
    });

    test('selecting an upazila resets union only', () {
      var state = const DonorSearchState(
        bloodGroup: 'B+',
        districtId: 1,
        upazilaId: 2,
        unionId: 3,
      );
      state = state.selectUpazila(5);
      expect(state.districtId, 1);
      expect(state.upazilaId, 5);
      expect(state.unionId, isNull);
    });
  });

  group('DonorSearchState sadar toggles', () => _sadarToggles());
}

void _sadarToggles() {
  test('sadar toggles are independent', () {
    var state = const DonorSearchState(upazilaSadar: true);
    state = state.toggleDistrictSadar(true);
    expect(state.districtSadar, isTrue);
    expect(state.upazilaSadar, isTrue);
    expect(state.sadarParam, 'upazila');

    state = state.toggleUpazilaSadar(false);
    expect(state.sadarParam, 'district');
  });

  test('toggling off yields no sadar param', () {
    var state = const DonorSearchState(districtSadar: true);
    state = state.toggleDistrictSadar(false);
    expect(state.sadarParam, isNull);
  });

  test('whole district drops upazila and union', () {
    var state = const DonorSearchState(
      bloodGroup: 'O-',
      districtId: 1,
      upazilaId: 2,
      unionId: 3,
    );
    state = state.toggleWholeDistrict(true);
    expect(state.wholeDistrict, isTrue);
    expect(state.searchReady, isTrue);
  });

  group('DonorSearchState readiness', () {
    test('requires blood group + district only', () {
      expect(
        const DonorSearchState(bloodGroup: 'A+', districtId: 1).searchReady,
        isTrue,
      );
      expect(const DonorSearchState(bloodGroup: 'A+').searchReady, isFalse);
      expect(const DonorSearchState(districtId: 1).searchReady, isFalse);
    });
  });
}
