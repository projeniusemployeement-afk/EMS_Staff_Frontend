import test from "node:test";
import assert from "node:assert/strict";
import { getOrganizationGreeting } from "../src/greeting.js";
import { dateKeyInTimeZone, monthKeyInTimeZone } from "../src/dateTime.js";

test("dashboard greeting follows Asia/Kolkata boundaries", () => {
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T23:29:59Z")), "Good night");
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T23:30:00Z")), "Good morning");
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T06:29:59Z")), "Good morning");
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T06:30:00Z")), "Good afternoon");
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T11:29:59Z")), "Good afternoon");
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T11:30:00Z")), "Good evening");
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T15:29:59Z")), "Good evening");
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T15:30:00Z")), "Good night");
});

test("dashboard greeting uses an explicit organization timezone", () => {
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T12:00:00Z"), "Asia/Kolkata"), "Good evening");
  assert.equal(getOrganizationGreeting(new Date("2026-10-26T12:00:00Z"), "UTC"), "Good afternoon");
});

test("dashboard date keys follow the organization timezone", () => {
  const instant = new Date("2026-11-30T19:00:00.000Z");
  assert.equal(dateKeyInTimeZone(instant, "Asia/Kolkata"), "2026-12-01");
  assert.equal(monthKeyInTimeZone(instant, "Asia/Kolkata"), "2026-12");
});
