import test from "node:test";
import assert from "node:assert/strict";
import { formatRelativeDeadline, taskHasExpired } from "../lib/task-deadlines.ts";

test("taskHasExpired correctly evaluates past and future due dates", () => {
  const now = 1700000000000;
  assert.equal(taskHasExpired({}, now), false);
  assert.equal(taskHasExpired({ due: new Date(now - 1000).toISOString() }, now), true);
  assert.equal(taskHasExpired({ due: new Date(now + 1000).toISOString() }, now), false);
});

test("formatRelativeDeadline produces readable relative time labels", () => {
  const now = Date.parse("2026-11-23T04:00:00.000Z"); // 11:00 WIB
  
  // No deadline
  assert.deepEqual(formatRelativeDeadline(undefined, now), { label: "Tanpa deadline", urgency: "none" });

  // Expired
  const past = new Date(now - 3600000).toISOString();
  assert.deepEqual(formatRelativeDeadline(past, now), { label: "Deadline berakhir", urgency: "expired" });

  // Today, 4 hours later (15:00 WIB)
  const todayLater = new Date(now + 4 * 3600000).toISOString();
  const relToday = formatRelativeDeadline(todayLater, now);
  assert.equal(relToday.urgency, "critical");
  assert.match(relToday.label, /Hari ini, 15[:.]00/);

  // Tomorrow
  const tomorrow = new Date(now + 24 * 3600000).toISOString();
  const relTomorrow = formatRelativeDeadline(tomorrow, now);
  assert.match(relTomorrow.label, /Besok/);
});
