const GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;

interface Props {
  value: string;
  onChange: (group: string) => void;
}

export function BloodGroupSelector({ value, onChange }: Props) {
  return (
    <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="blood group">
      {GROUPS.map((g) => {
        const selected = value === g;
        return (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(g)}
            className={`relative h-12 rounded-xl border-2 text-base font-bold transition-all duration-200 ease-out select-none ${
              selected
                ? 'border-red-600 bg-red-600 text-white scale-105 shadow-lg shadow-red-600/30'
                : 'border-gray-200 bg-white text-gray-700 hover:border-red-300 hover:bg-red-50 active:scale-95'
            }`}
          >
            {g}
            {selected ? (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[11px] font-bold text-white shadow ring-2 ring-white">
                ✓
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
