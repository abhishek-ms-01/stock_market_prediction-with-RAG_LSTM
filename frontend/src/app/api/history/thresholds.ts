export function thresholdStudy(days: string[]) {
  const recent = new Set([...days].sort().slice(-10));
  const levels = Array.from({ length: 26 }, (_, i) => ({
    minimum: 55 + i, count: 0, hits: 0, recentCount: 0, recentHits: 0, sessions: new Set<string>()
  }));

  function add(origin: string, score: number, correct: number) {
    if (score < 0.55) return;
    const day = origin.slice(0, 10);
    const later = recent.has(day);
    for (const level of levels) {
      if (score < level.minimum / 100) break;
      level.count++;
      level.hits += correct;
      level.sessions.add(day);
      if (later) {
        level.recentCount++;
        level.recentHits += correct;
      }
    }
  }

  function results() {
    return levels.map(({ sessions, ...level }) => ({ ...level, sessions: sessions.size }));
  }
  return { add, results };
}
