import test from "node:test";
import assert from "node:assert/strict";
import { getIndiaClock, getWorkReportSubmissionStatus, getWorkReportWindow } from "../src/workReportWindows.js";

const indiaTime = value => new Date(`2026-11-30T${value}+05:30`);
const windows = { morningUpdateEnabled: true, morningUpdateStartTime: "10:00", morningUpdateEndTime: "12:00", eveningUpdateEnabled: true, eveningUpdateStartTime: "15:00", eveningUpdateEndTime: "20:00" };

test("work report windows use the shared configured schedule in IST", () => {
  const date = "2026-11-30";
  assert.match(getWorkReportWindow("morning", date, null, indiaTime("09:59:59"), windows).message, /opens at 10:00 AM IST/i);
  assert.equal(getWorkReportWindow("morning", date, null, indiaTime("10:00:00"), windows).canSubmit, true);
  assert.equal(getWorkReportWindow("morning", date, null, indiaTime("12:00:59"), windows).canSubmit, true);
  assert.match(getWorkReportWindow("morning", date, null, indiaTime("12:01:00"), windows).message, /closed/i);
  assert.match(getWorkReportWindow("evening", date, null, indiaTime("14:59:59"), windows).message, /opens at 3:00 PM IST/i);
  assert.equal(getWorkReportWindow("evening", date, null, indiaTime("15:00:00"), windows).canSubmit, true);
  assert.equal(getWorkReportWindow("evening", date, null, indiaTime("20:00:59"), windows).canSubmit, true);
  assert.match(getWorkReportWindow("evening", date, null, indiaTime("20:01:00"), windows).message, /closed/i);
});

test("disabled, submitted, missing-settings, and non-today updates are read only", () => {
  assert.match(getWorkReportWindow("morning", "2026-11-30", null, indiaTime("10:30:00"), {}).message, /disabled/i);
  const submitted = getWorkReportWindow("morning", "2026-11-30", "2026-11-30T04:00:00Z", indiaTime("10:00:00"), windows);
  assert.equal(submitted.canSubmit, false);
  assert.match(submitted.message, /already submitted/i);
  assert.equal(getWorkReportWindow("evening", "2026-11-29", null, indiaTime("17:00:00"), windows).canSubmit, false);
  assert.equal(getWorkReportWindow("morning", "2026-11-30", null, indiaTime("10:00:00"), null).canSubmit, false);
  assert.equal(getIndiaClock(indiaTime("16:00:00")).date, "2026-11-30");
});

test("submission status prioritizes submitted updates and uses the configured IST window", () => {
  const date = "2026-11-30";
  assert.equal(getWorkReportSubmissionStatus("morning", date, "2026-11-30T04:00:00Z", indiaTime("18:00:00"), windows), "Submitted");
  assert.equal(getWorkReportSubmissionStatus("morning", date, null, indiaTime("11:30:00"), windows), "Not Submitted");
  assert.equal(getWorkReportSubmissionStatus("morning", date, null, indiaTime("12:01:00"), windows), "Window Closed");
  assert.equal(getWorkReportSubmissionStatus("evening", "2026-11-29", null, indiaTime("16:00:00"), windows), "Window Closed");
  assert.equal(getWorkReportSubmissionStatus("evening", "2026-12-01", null, indiaTime("16:00:00"), windows), "Not Submitted");
  assert.equal(getWorkReportSubmissionStatus("morning", date, null, indiaTime("10:30:00"), {}), "Not Submitted");
});
