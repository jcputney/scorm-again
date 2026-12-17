import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const DEPRECATED = ["completion_status_on_failed", "strict_errors"];

/** Blanks comments and quoted strings, so only code can count as a read. */
const code = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/gm, (text) =>
    text.startsWith("/") ? "" : '""',
  );
const reads = (name: string, source: string) =>
  new RegExp(`settings\\s*\\??\\.\\s*${name}\\b(?!\\s*=[^=])`).test(code(source));

it("counts only reads of the exact setting name in code", () => {
  expect(reads("autocommit", "if (this.settings.autocommit) {}")).toBe(true);
  expect(reads("autocommit", "const x = settings?.autocommit ?? false;")).toBe(true);
  expect(reads("autocommit", "if (this.settings\n  .autocommit) {}")).toBe(true);
  expect(reads("autocommit", "this.settings\n  .autocommit = true;")).toBe(false);
  expect(reads("autocommit", "this.settings.autocommit = true;")).toBe(false);
  expect(reads("autocommit", 'log("settings.autocommit");')).toBe(false);
  expect(reads("autocommit", "log('settings.autocommit'); // settings.autocommit")).toBe(false);
  expect(reads("autocommit", "/* settings.autocommit */")).toBe(false);
  expect(reads("autocommitseconds", "this.settings.autocommitSeconds * 1000")).toBe(false);
  expect(reads("autocommit", 'fetch("https://lms.invalid"); this.settings.autocommit;')).toBe(true);
});

it("reads every public setting except the deprecated ones", () => {
  const types = readFileSync("src/types/api_types.ts", "utf8");
  const body = /export type Settings = \{\n([\s\S]*?)\n\};/.exec(types)![1]!;
  const declared = [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((match) => match[1]!);
  expect(declared).toContain("lmsCommitUrl");

  const source = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !file.startsWith("types"))
    .map((file) => readFileSync(join("src", file), "utf8"))
    .join("\n");
  const unread = declared.filter((name) => !reads(name, source));
  expect(unread.sort()).toEqual(DEPRECATED);

  for (const name of DEPRECATED) {
    expect(body).toMatch(new RegExp(`@deprecated[^\\n]*\\n {2}${name}\\?`));
  }
});
