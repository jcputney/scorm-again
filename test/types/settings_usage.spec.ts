import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const DEPRECATED = ["completion_status_on_failed", "strict_errors"];

it("reads every public setting except the deprecated ones", () => {
  const types = readFileSync("src/types/api_types.ts", "utf8");
  const body = /export type Settings = \{\n([\s\S]*?)\n\};/.exec(types)![1]!;
  const declared = [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((match) => match[1]!);
  expect(declared).toContain("lmsCommitUrl");

  const source = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !file.startsWith("types"))
    .map((file) => readFileSync(join("src", file), "utf8"))
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const unread = declared.filter(
    (name) => !new RegExp(`settings\\??\\.${name}\\b(?!\\s*=[^=])`, "i").test(source),
  );
  expect(unread.sort()).toEqual(DEPRECATED);

  for (const name of DEPRECATED) {
    expect(body).toMatch(new RegExp(`@deprecated[^\\n]*\\n {2}${name}\\?`));
  }
});
