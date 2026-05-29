const fs = require("fs");
const path = require("path");

const requiredPaths = [
  "README.md",
  "docs/project-plan.md",
  "docs/architecture.md",
  "docs/phase-1-research.md",
  "docs/decision-log.md",
  "extension/manifest.json",
  "extension/src/background/service-worker.js",
  "extension/src/content/content-script.js",
  "extension/src/popup/popup.html",
  "extension/src/popup/popup.css",
  "extension/src/popup/popup.js",
  "docs/manual-test.md"
];

let failed = false;

for (const relativePath of requiredPaths) {
  const absolutePath = path.join(process.cwd(), relativePath);
  if (!fs.existsSync(absolutePath)) {
    console.error(`Missing ${relativePath}`);
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}

console.log("Project scaffold looks good.");
