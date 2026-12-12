// Build the site and publish dist/ to the gh-pages branch of this repo's origin.
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: "inherit" });
const out = (cmd) => execSync(cmd).toString().trim();

const remote = out("git remote get-url origin");
const name = out("git config user.name");
const email = out("git config user.email");

run("npm run build");
rmSync("dist/.git", { recursive: true, force: true });
run("git init -q -b gh-pages", "dist");
run(`git -c user.name="${name}" -c user.email="${email}" add -A`, "dist");
run(`git -c user.name="${name}" -c user.email="${email}" commit -q -m "Deploy ${new Date().toISOString()}"`, "dist");
run(`git push -f "${remote}" gh-pages`, "dist");
rmSync("dist/.git", { recursive: true, force: true });
console.log("Deployed to gh-pages.");
