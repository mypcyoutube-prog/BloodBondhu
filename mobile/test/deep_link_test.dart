import 'package:flutter_test/flutter_test.dart';

import 'package:bloodbd/core/notifications/deep_link.dart';

void main() {
  test('request notifications go to the request detail', () {
    expect(
      notificationRoute(type: 'request.new', refType: 'request', refId: 7),
      '/requests/7',
    );
    expect(
      notificationRoute(type: 'request.response', refId: 12),
      '/requests/12',
    );
  });

  test('notice notifications go to the notice detail', () {
    expect(
      notificationRoute(type: 'notice.pinned', refType: 'notice', refId: 3),
      '/notices/3',
    );
    expect(notificationRoute(type: 'notice.broadcast', refId: 9), '/notices/9');
  });

  test('role proposals go to the profile tab', () {
    expect(
      notificationRoute(type: 'role.proposed', refType: null, refId: null),
      '/profile',
    );
  });

  test('unknown types fall back to the notifications list', () {
    expect(
      notificationRoute(type: 'something.else', refId: null),
      '/notifications',
    );
    expect(notificationRoute(type: '', refId: 5), '/notifications');
  });
}
