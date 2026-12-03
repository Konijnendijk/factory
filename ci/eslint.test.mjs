import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { before, after, test } from "node:test";

const repo = resolve(import.meta.dirname, "..");
const root = mkdtempSync(join(tmpdir(), "factory-lint-"));

function write(name, text) {
  const path = join(root, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return path;
}

function lint() {
  assert.ok(process.env.npm_execpath, "Run the suite with npm run test:lint");
  const result = spawnSync(process.execPath, [process.env.npm_execpath, "run", "lint:docs"], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
    timeout: 20_000,
  });
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

before(() => {
  for (const name of [".gitignore", "eslint.config.mjs", "package.json"]) {
    copyFileSync(join(repo, name), join(root, name));
  }
  symlinkSync(join(repo, "node_modules"), join(root, "node_modules"),
    process.platform === "win32" ? "junction" : "dir");
  write(".example/settings.json", '{"enabled":true}\n');
  write("knowledge-base/guide.md", "---\ntitle: Guide\n---\n\n# Guide\n\n~~Old~~ [new](https://example.invalid).\n");
  write("package-lock.json", '{"packages":{"":{}}}\n');
});

after(() => rmSync(root, { force: true, recursive: true }));

test("lints a filtered tree with dotfiles, GFM, YAML, and an npm root key", () => {
  const { status, output } = lint();
  assert.equal(status, 0, output);
});

test("malformed JSON, duplicate keys, and an empty GFM link fail without rewriting files", async (t) => {
  const cases = [
    [".example/settings.json", '{"broken":\n', /Parsing error/i],
    [".example/settings.json", '{"key":1,"key":2}\n', /json\/no-duplicate-keys/],
    ["knowledge-base/guide.md", "---\ntitle: Guide\n---\n\n# Guide\n\n<!-- eslint-disable markdown/no-empty-links -->\n\n[empty]()\n", /markdown\/no-empty-links/],
    ["package-lock.json", '{"packages":{"":{},"":{}}}\n', /json\/no-duplicate-keys/],
  ];
  for (const [name, invalid, diagnostic] of cases) {
    await t.test(name + " " + diagnostic, () => {
      const original = readFileSync(join(root, name), "utf8");
      const path = write(name, invalid);
      try {
        const { status, output } = lint();
        assert.equal(status, 1, output);
        assert.match(output, diagnostic);
        assert.equal(readFileSync(path, "utf8"), invalid);
      } finally {
        write(name, original);
      }
    });
  }
});

test("lints new files without Git, but skips ignored, dependency, and Factory state paths", () => {
  const invalid = '{"broken":\n';
  write(".cache/invalid.json", invalid);
  write("tools/node_modules/dependency/invalid.json", invalid);
  write("bootstrap/.factory-local/invalid.json", invalid);
  const path = write("new-not-staged.json", invalid);
  try {
    const { status, output } = lint();
    assert.equal(status, 1, output);
    assert.match(output, /new-not-staged\.json/);
    assert.equal(readFileSync(path, "utf8"), invalid);
  } finally {
    rmSync(path);
  }
  const { status, output } = lint();
  assert.equal(status, 0, output);
});
