// Default meeting slots used by the "Create this Saturday/Monday meeting" buttons (IST).
// Durations are assumptions; adjust if the meetings run longer or shorter.
export const MEETING_DEFAULTS = {
  saturday: { weekday: 6, hour: 20, minute: 0, durationMin: 90, title: "F3H Mission" },
  monday: { weekday: 1, hour: 21, minute: 0, durationMin: 60, title: "Inner Circle Master Mind" },
} as const;
