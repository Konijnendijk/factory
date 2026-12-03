import { fileURLToPath } from "node:url";
import json from "@eslint/json";
import markdown from "@eslint/markdown";
import { defineConfig, globalIgnores, includeIgnoreFile } from "eslint/config";

export default defineConfig([
  includeIgnoreFile(fileURLToPath(new URL(".gitignore", import.meta.url))),
  globalIgnores(["**/node_modules/", "bootstrap/.factory-local/"]),
  {
    files: ["**/*.json"],
    plugins: { json },
    extends: ["json/recommended"],
    language: "json/json",
  },
  {
    files: ["**/*.md"],
    plugins: { markdown },
    extends: ["markdown/recommended"],
    language: "markdown/gfm",
    languageOptions: { frontmatter: "yaml" },
  },
  {
    // npm identifies the root package with the empty key in `packages`.
    files: ["package-lock.json"],
    rules: { "json/no-empty-keys": "off" },
  },
  {
    // OKF metadata titles are not headings in the rendered document.
    files: ["knowledge-base/**/*.md"],
    rules: { "markdown/no-multiple-h1": ["error", { frontmatterTitle: "" }] },
  },
]);
