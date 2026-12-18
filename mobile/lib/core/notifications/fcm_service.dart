import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

import 'deep_link.dart';

@pragma('vm:entry-point')
Future<void> fcmBackgroundHandler(RemoteMessage message) async {
  // Background/terminated: the system tray already shows the notification.
  // Tapping it cold-starts the app; FcmService.init picks it up through
  // getInitialMessage() below.
}

class FcmService {
  FcmService();

  final _plugin = FlutterLocalNotificationsPlugin();

  String _channelFor(String type) {
    if (type.startsWith('request.')) return 'urgent_requests';
    if (type.startsWith('moderation.')) return 'moderation';
    return 'general';
  }

  Future<void> init({
    required void Function(String route) onOpenRoute,
  }) async {
    try {
      const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
      await _plugin.initialize(
        const InitializationSettings(android: androidInit),
      );

      final android = _plugin.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
      await android?.createNotificationChannel(
        const AndroidNotificationChannel(
          'urgent_requests',
          'urgent_requests',
          importance: Importance.high,
        ),
      );
      await android?.createNotificationChannel(
        const AndroidNotificationChannel('general', 'general'),
      );
      await android?.createNotificationChannel(
        const AndroidNotificationChannel('moderation', 'moderation'),
      );

      await FirebaseMessaging.instance
          .setForegroundNotificationPresentationOptions(
        alert: true,
        badge: true,
        sound: true,
      );

      FirebaseMessaging.onMessage.listen((message) {
        final n = message.notification;
        if (n == null) return;
        final type = message.data['type']?.toString() ?? '';
        _plugin.show(
          n.hashCode,
          n.title,
          n.body,
          NotificationDetails(
            android: AndroidNotificationDetails(
              _channelFor(type),
              _channelFor(type),
              importance: type.startsWith('request.')
                  ? Importance.high
                  : Importance.defaultImportance,
              priority: type.startsWith('request.')
                  ? Priority.high
                  : Priority.defaultPriority,
            ),
          ),
        );
      });

      void handleData(RemoteMessage message) {
        final type = message.data['type']?.toString() ?? '';
        final refType = message.data['ref_type']?.toString();
        final refId = int.tryParse(message.data['ref_id']?.toString() ?? '');
        onOpenRoute(notificationRoute(
          type: type,
          refType: refType,
          refId: refId,
        ));
      }

      FirebaseMessaging.onMessageOpenedApp.listen(handleData);
      final initial = await FirebaseMessaging.instance.getInitialMessage();
      if (initial != null) handleData(initial);
    } catch (_) {
      // Push is optional: never crash the app when Firebase is unconfigured.
    }
  }

  /// Android 13+: explain why push is useful BEFORE the OS permission
  /// dialog. [showRationale] returns true when the user agrees. If the
  /// app already has permission the explanation is skipped.
  static Future<bool> requestPermissionWithRationale(
    Future<bool> Function() showRationale,
  ) async {
    final fcm = FirebaseMessaging.instance;
    try {
      final settings = await fcm.getNotificationSettings();
      final status = settings.authorizationStatus;
      final alreadyGranted = status == AuthorizationStatus.authorized ||
          status == AuthorizationStatus.provisional;
      if (!alreadyGranted) {
        final agreed = await showRationale();
        if (!agreed) return false;
      }
      final result = await fcm.requestPermission();
      return result.authorizationStatus == AuthorizationStatus.authorized ||
          result.authorizationStatus == AuthorizationStatus.provisional;
    } catch (_) {
      // Web/desktop or unconfigured Firebase: push stays optional.
      return false;
    }
  }
}
