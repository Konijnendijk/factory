import { fileURLToPath } from "node:url";
import json from "@eslint/json";
import markdown from "@eslint/markdown";
import { defineConfig, globalIgnores, includeIgnoreFile } from "eslint/config";

export default defineConfig([
  includeIgnoreFile(fileURLToPath(new URL(".gitignore", import.meta.url))),
  globalIgnores([
    "**/node_modules/",
    "bootstrap/.factory-local/",
    "ci/dagger/sdk/",
    "ci/dagger/clients/core/",
  ]),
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
]);
