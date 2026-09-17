import { TEST_CASES } from "../src/data/testCases";
import { runAnalysis } from "../src/services/analysisEngine";

let passed = 0;
for (const tc of TEST_CASES) {
  const result = runAnalysis(tc.content, tc.inputType);
  const ok = result.riskLevel === tc.expectedLevel && result.category === tc.expectedCategory;
  if (ok) passed++;
  console.log(
    `${ok ? "PASS" : "FAIL"} | ${tc.title} | expected ${tc.expectedLevel}/${tc.expectedCategory} | got ${result.riskScore} ${result.riskLevel}/${result.category}`
  );
}
console.log(`\n${passed}/${TEST_CASES.length} passed`);

// Edge cases
const empty = runAnalysis("", "message");
console.log("\nEmpty input ->", empty.riskScore, empty.riskLevel, empty.indicators.length, "indicators");

const long = runAnalysis("a".repeat(5000) + " otp pin click http://x.com urgent", "message");
console.log("Long input ->", long.riskScore, long.riskLevel);

const malformedUrl = runAnalysis("not a url at all!!", "url");
console.log("Malformed URL ->", malformedUrl.riskScore, malformedUrl.riskLevel, malformedUrl.urlFinding?.issues);
