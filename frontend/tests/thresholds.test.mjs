import { test } from "node:test";
import assert from "node:assert/strict";
import { thresholdStudy } from "../src/app/api/history/thresholds.ts";

test("inclusive thresholds, distinct sessions and chronological split", () => {
  const days = Array.from({length: 30}, (_, i) => "2026-11-" + String(i+1).padStart(2, "0"));
  const study = thresholdStudy([...days].reverse());
  study.add(days[19]+"T10:00", 0.71, 1);
  study.add(days[19]+"T10:05", 0.72, 0);
  study.add(days[20]+"T10:00", 0.71, 1);
  study.add(days[21]+"T10:00", 0.70999, 0);
  const levels = study.results();
  assert.equal(levels.length, 26);
  assert.deepEqual(levels.find(l => l.minimum === 71), {
    minimum: 71, count: 3, hits: 2, recentCount: 1, recentHits: 1, sessions: 2
  });
  assert.equal(levels.find(l => l.minimum === 73).count, 0);
  assert.equal(levels[0].count, 4);
});
