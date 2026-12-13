// Wednesday, June 17, 2026
export const itinerary = [
  ["8:00 AM", "fitness", "Morning run"],
  ["9:30 AM", "rivet", "Sprint planning"],
  ["11:00 AM", "cs", "Practice binary trees"],
  ["1:15 PM", "prayer", "Dhuhr prayer"],
  ["3:00 PM", "dorm", "Dashboard wireframes"],
];
export const deadlines = [
  [18, "rivet", "Submit sprint proposal"],
  [19, "dorm", "Finalize MVP designs"],
  [21, "cs", "Complete trees problem set"],
  [23, "rivet", "Prepare demo slides"],
];
export const week = [
  [
    ["rivet", "Team sync"],
    ["fitness", "Upper body"],
  ],
  [
    ["cs", "Arrays"],
    ["dorm", "User research"],
  ],
  itinerary.map(([, id, title]) => [id, title]),
  [
    ["rivet", "Sprint proposal"],
    ["fitness", "Leg day"],
  ],
  [
    ["prayer", "Jumu’ah"],
    ["dorm", "MVP designs"],
  ],
  [["fitness", "Long run"]],
  [
    ["cs", "Trees set"],
    ["prayer", "Reflection"],
  ],
];
export const summaries = {
  rivet: "4 of 6 tasks done",
  dorm: "2 of 5 designs ready",
  cs: "8 problems solved",
  fitness: "3 workouts logged",
  prayer: "12 prayers logged",
};
