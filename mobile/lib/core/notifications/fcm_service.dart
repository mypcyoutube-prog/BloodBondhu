import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

@pragma('vm:entry-point')
Future<void> fcmBackgroundHandler(RemoteMessage message) async {
  // Background/terminated: the system tray already shows the notification.
  // No work needed here in v1; keep the handler a no-op so the app does not
  // crash on cold start from a notification tap.
}

class FcmService {
  const FcmService();

  final _plugin = FlutterLocalNotificationsPlugin();

  Future<void> init({
    required void Function(String refType, int refId) onOpenRef,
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

      await FirebaseMessaging.instance.setForegroundNotificationPresentationOptions(
        alert: true,
        badge: true,
        sound: true,
      );

      FirebaseMessaging.onMessage.listen((message) {
        final n = message.notification;
        if (n == null) return;
        _plugin.show(
          n.hashCode,
          n.title,
          n.body,
          const NotificationDetails(
            android: AndroidNotificationDetails(
              'general',
              'general',
              importance: Importance.defaultImportance,
              priority: Priority.defaultPriority,
            ),
          ),
        );
      });

      void handleData(RemoteMessage message) {
        final refType = message.data['ref_type']?.toString();
        final refId = int.tryParse(message.data['ref_id']?.toString() ?? '');
        if (refType != null && refId != null) {
          onOpenRef(refType, refId);
        }
      }

      FirebaseMessaging.onMessageOpenedApp.listen(handleData);
      final initial = await FirebaseMessaging.instance.getInitialMessage();
      if (initial != null) handleData(initial);
    } catch (_) {
      // Push is optional: never crash the app when Firebase is unconfigured.
    }
  }
}
