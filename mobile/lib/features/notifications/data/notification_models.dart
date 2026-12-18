class AppNotification {
  const AppNotification({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.isRead,
    required this.createdAt,
    this.refType,
    this.refId,
  });

  final int id;
  final String type;
  final String title;
  final String body;
  final String? refType;
  final int? refId;
  final bool isRead;
  final DateTime createdAt;

  factory AppNotification.fromJson(Map<String, dynamic> json) =>
      AppNotification(
        id: (json['id'] as num).toInt(),
        type: (json['type'] as String?) ?? '',
        title: (json['title'] as String?) ?? '',
        body: (json['body'] as String?) ?? '',
        refType: json['ref_type'] as String?,
        refId: json['ref_id'] == null ? null : (json['ref_id'] as num).toInt(),
        isRead: json['is_read'] == true || json['is_read'] == 1,
        createdAt:
            DateTime.tryParse(json['created_at'].toString()) ?? DateTime.now(),
      );
}
