import path from "node:path";
import { runJobFile } from "./run-job.ts";

async function main() {
  const jobFlag = process.argv.indexOf("--job");
  const jobArg = jobFlag >= 0 ? process.argv[jobFlag + 1] : process.argv.find((arg) => arg.endsWith(".json"));
  if (!jobArg) {
    throw new Error("Usage: npm run generate -- --job ./data/jobs/job.json");
  }
  const summary = await runJobFile(path.resolve(jobArg));
  console.log(JSON.stringify(summary, null, 2));
}

const isCli = process.argv[1]?.includes("generate");
if (isCli) {
  await main();
}
