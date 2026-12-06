import { execSync } from "child_process";

const commits = execSync("git log --format=%H", { encoding: "utf8" })
  .trim()
  .split("\n");

for (const hash of commits) {
  const msg = execSync(`git log -1 --format=%s ${hash}`, {
    encoding: "utf8",
  }).trim();
  try {
    const diff = execSync(`git show ${hash} --stat`, { encoding: "utf8" });
    if (
      diff.includes("Promo") ||
      diff.includes("Rate") ||
      diff.includes("App.jsx") ||
      diff.includes("index.css")
    ) {
      console.log(`Commit ${hash.slice(0, 7)}: ${msg}`);
    }
  } catch (e) {}
}
