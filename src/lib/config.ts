// Default meeting slots used by the "Create this Saturday/Monday meeting" buttons.
// PLACEHOLDER times: change these to the real F3H meeting times (IST).
export const MEETING_DEFAULTS = {
  saturday: { weekday: 6, hour: 19, minute: 0, durationMin: 90, title: "Saturday Weekly Meeting" },
  monday: { weekday: 1, hour: 20, minute: 0, durationMin: 60, title: "Monday Weekly Meeting" },
} as const;
