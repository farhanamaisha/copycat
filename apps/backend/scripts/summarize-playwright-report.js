const fs = require("node:fs");
const path = require("node:path");

const reportPath = process.argv[2];
if (!reportPath) {
  throw new Error("Provide the Playwright JSON report path.");
}

const report = JSON.parse(
  fs.readFileSync(path.resolve(reportPath), "utf8"),
);
const results = [];

function collect(suite) {
  for (const spec of suite.specs || []) {
    for (const test of spec.tests || []) {
      for (const result of test.results || []) {
        results.push({
          title: spec.title,
          status: result.status,
          duration: result.duration || 0,
          errors: result.errors || [],
        });
      }
    }
  }

  for (const child of suite.suites || []) collect(child);
}

for (const suite of report.suites || []) collect(suite);

const executed = results.filter((result) => result.status !== "skipped");
const passed = executed.filter((result) => result.status === "passed");
const failures = executed.filter((result) => result.status !== "passed");
const durations = executed
  .map((result) => result.duration)
  .sort((left, right) => left - right);

function percentile(fraction) {
  if (!durations.length) return null;
  return durations[Math.max(0, Math.ceil(fraction * durations.length) - 1)];
}

console.log(
  JSON.stringify(
    {
      total: results.length,
      executed: executed.length,
      skipped: results.length - executed.length,
      passed: passed.length,
      failed: failures.length,
      passRatePercent: executed.length
        ? Number(((passed.length / executed.length) * 100).toFixed(2))
        : null,
      latencyMs: {
        average: durations.length
          ? Math.round(
              durations.reduce((total, duration) => total + duration, 0) /
                durations.length,
            )
          : null,
        p50: percentile(0.5),
        p95: percentile(0.95),
      },
      errors: failures.flatMap((result) =>
        result.errors.map((error) => ({
          test: result.title,
          message: error.message,
        })),
      ),
    },
    null,
    2,
  ),
);
