import { shift, sunday } from "./dates.js";

// The lines show one route through the topics. They never gate access.
const rows = [
  ["Arrays and Hashing"],
  ["Two Pointers", "Stack"],
  ["Binary Search", "Sliding Window", "Linked List"],
  ["Trees"],
  ["Heap / Priority Queue", "Tries", "Backtracking"],
  ["Intervals", "Greedy", "Graphs", "1-D Dynamic Programming"],
  ["Advanced Graphs", "2-D Dynamic Programming", "Bit Manipulation"],
  ["Math & Geometry"],
];

// For each row, indices of connected nodes in the previous row.
const links = [
  [[]], [[0], [0]], [[0], [0], [0]], [[0, 2]], [[0], [0], [0]],
  [[0], [0], [2], [2]], [[2], [2, 3], [3]], [[1, 2]],
];

export const completedCount = items => items.filter(item => item.completed).length;

export function topicRows(problems) {
  const topics = new Map();
  for (const problem of problems) {
    if (!topics.has(problem.topic)) topics.set(problem.topic, []);
    topics.get(problem.topic).push(problem);
  }
  const grid = rows.map((row, y) => row.map((name, i) => {
    const items = topics.get(name) || [];
    topics.delete(name);
    return { name, items, parents: links[y][i] };
  }));
  // New catalog topics remain reachable even before they have a map position.
  for (const [name, items] of topics) grid.push([{ name, items, parents: [0] }]);
  return grid;
}

export function practiceWeeks(today, practice) {
  const counts = new Map(practice.map(({day, count}) => [day, count]));
  const start = shift(sunday(today), -19 * 7);
  return Array.from({ length: 20 }, (_, w) => Array.from({ length: 7 }, (_, d) => {
    const day = shift(start, w * 7 + d);
    return { day, count: counts.get(day) ?? 0 };
  }));
}
