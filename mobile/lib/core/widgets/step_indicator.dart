import 'package:flutter/material.dart';

import '../theme/colors.dart';

/// Six-step registration indicator: numbered circles joined by lines, done
/// steps get a check, the active step is highlighted red, labels below.
class StepIndicator extends StatelessWidget {
  const StepIndicator({
    super.key,
    required this.current,
    required this.labels,
  });

  /// Zero-based active step.
  final int current;
  final List<String> labels;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var i = 0; i < labels.length; i++) ...[
          if (i > 0)
            Expanded(
              child: Container(
                height: 2,
                color: i <= current ? AppColors.brand : AppColors.border,
              ),
            ),
          _StepDot(
            index: i,
            label: labels[i],
            state: i < current
                ? _StepState.done
                : i == current
                    ? _StepState.active
                    : _StepState.upcoming,
          ),
        ],
      ],
    );
  }
}

enum _StepState { done, active, upcoming }

class _StepDot extends StatelessWidget {
  const _StepDot(
      {required this.index, required this.label, required this.state});

  final int index;
  final String label;
  final _StepState state;

  @override
  Widget build(BuildContext context) {
    final active = state != _StepState.upcoming;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 26,
          height: 26,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: state == _StepState.active
                ? AppColors.brand
                : state == _StepState.done
                    ? AppColors.brandSoft
                    : Colors.transparent,
            border: Border.all(
              color: active ? AppColors.brand : AppColors.border,
              width: 2,
            ),
          ),
          child: state == _StepState.done
              ? const Icon(Icons.check, size: 16, color: AppColors.brand)
              : Text(
                  '${index + 1}',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                    color: state == _StepState.active
                        ? Colors.white
                        : AppColors.textSecondary,
                  ),
                ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: 10,
            fontWeight: active ? FontWeight.w600 : FontWeight.w400,
            color: active ? AppColors.brand : AppColors.textSecondary,
          ),
        ),
      ],
    );
  }
}
