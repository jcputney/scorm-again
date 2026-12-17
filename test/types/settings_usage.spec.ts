import { parseSync } from "@swc/core";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const DEPRECATED = ["completion_status_on_failed", "strict_errors"];

/** Names that the code reads as `settings.<name>` or `settings?.<name>`; strings and comments do not count. */
const settingReads = (source: string): Set<string> => {
  const names = new Set<string>();
  const walk = (node: any, parent: any): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((child) => walk(child, parent));
    if (node.type === "MemberExpression" && node.property.type === "Identifier") {
      const owner = node.object;
      const ownerName =
        owner.type === "Identifier"
          ? owner.value
          : owner.type === "MemberExpression" && owner.property.type === "Identifier"
            ? owner.property.value
            : "";
      const assigned =
        parent?.type === "AssignmentExpression" && parent.operator === "=" && parent.left === node;
      if (ownerName.endsWith("settings") && !assigned) names.add(node.property.value);
    }
    for (const key in node) if (key !== "span") walk(node[key], node);
  };
  walk(parseSync(source, { syntax: "typescript" }), null);
  return names;
};
const reads = (name: string, source: string) => settingReads(source).has(name);

it("counts only reads of the exact setting name in code", () => {
  expect(reads("autocommit", "if (this.settings.autocommit) {}")).toBe(true);
  expect(reads("autocommit", "const x = settings?.autocommit ?? false;")).toBe(true);
  expect(reads("autocommit", "if (this.settings\n  .autocommit) {}")).toBe(true);
  expect(reads("autocommit", "log(`${this.settings.autocommit}`);")).toBe(true);
  expect(reads("autocommit", "this.settings\n  .autocommit = true;")).toBe(false);
  expect(reads("autocommit", "this.settings.autocommit = true;")).toBe(false);
  expect(reads("autocommit", 'log("settings.autocommit");')).toBe(false);
  expect(reads("autocommit", "log(`settings.autocommit`);")).toBe(false);
  expect(reads("autocommit", "log('settings.autocommit'); // settings.autocommit")).toBe(false);
  expect(reads("autocommit", "/* settings.autocommit */")).toBe(false);
  expect(reads("autocommitseconds", "this.settings.autocommitSeconds * 1000")).toBe(false);
});

it("reads every public setting except the deprecated ones", () => {
  const types = readFileSync("src/types/api_types.ts", "utf8");
  const body = /export type Settings = \{\n([\s\S]*?)\n\};/.exec(types)![1]!;
  const declared = [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((match) => match[1]!);
  expect(declared).toContain("lmsCommitUrl");

  const read = new Set<string>();
  for (const file of readdirSync("src", { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".ts") || file.startsWith("types")) continue;
    settingReads(readFileSync(join("src", file), "utf8")).forEach((name) => read.add(name));
  }
  const unread = declared.filter((name) => !read.has(name));
  expect(unread.sort()).toEqual(DEPRECATED);

  for (const name of DEPRECATED) {
    expect(body).toMatch(new RegExp(`@deprecated[^\\n]*\\n {2}${name}\\?`));
  }
});
