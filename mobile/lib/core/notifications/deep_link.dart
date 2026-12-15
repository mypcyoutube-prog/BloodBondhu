/// Maps a notification (list item or push payload) to the route the user
/// should land on. Shared by the notifications screen and FCM taps so
/// both behave identically.
///
/// Backend payload fields (notify.ts): type (e.g. request.new,
/// notice.broadcast, role.proposed), ref_type, ref_id.
String notificationRoute({
  required String type,
  String? refType,
  int? refId,
}) {
  if (type.startsWith('request.') || refType == 'request') {
    if (refId != null) return '/requests/$refId';
  }
  if (type.startsWith('notice.') || refType == 'notice') {
    if (refId != null) return '/notices/$refId';
  }
  if (type.startsWith('role.')) return '/profile';
  return '/notifications';
}
