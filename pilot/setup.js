import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { memoryFile } from "./cases.js";

// Only what a run needs. Leaving the rest out keeps the user's own memories, git name
// and editor session away from the test.
export const cleanEnv = () => ({
  PATH: process.env.PATH, HOME: process.env.HOME, USER: process.env.USER, TMPDIR: process.env.TMPDIR ?? tmpdir(), LANG: "en_US.UTF-8",
  ...(process.env.CLAUDE_CONFIG_DIR ? { CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR } : {}),
  CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
  GIT_CONFIG_GLOBAL: "/dev/null",
});

// A new throwaway project with one commit.
export function makeProject(c, condition) {
  const dir = mkdtempSync(path.join(tmpdir(), "project-"));
  const memory = memoryFile(c, condition);
  for (const [name, text] of Object.entries({ ...c.files, ...(memory ? { "CLAUDE.md": memory } : {}) })) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), text);
  }
  const git = (...args) => execFileSync("git", args, { cwd: dir, env: cleanEnv() });
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test User");
  git("config", "user.email", "test@example.com");
  git("add", ".");
  git("commit", "-q", "-m", "Start the project");
  return dir;
}
