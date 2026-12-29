// 名前の誤りと型は TypeScript が調べる。ここでは、書き方の誤りと関数の大きさを調べる。
export default [
  { ignores: ["dist/", "reports/", "test-results/", ".stryker-tmp/", ".venv/", "lean/"] },
  {
    files: ["**/*.js", "**/*.mjs"],
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      // 関数の大きさ。上限は pyproject.toml の ruff と同じ
      complexity: ["error", 10],
      "max-statements": ["error", 50],
      "max-params": ["error", 5],
      "max-depth": ["error", 5],
      // 書き方の誤り
      "array-callback-return": "error",
      "no-const-assign": "error",
      "no-constant-condition": "error",
      "no-dupe-else-if": "error",
      "no-dupe-keys": "error",
      "no-duplicate-case": "error",
      "no-empty": "error",
      "no-fallthrough": "error",
      "no-self-assign": "error",
      "no-self-compare": "error",
      "no-unreachable": "error",
      "no-unsafe-finally": "error",
      "no-unused-expressions": "error",
      "no-unused-vars": "error",
      "no-useless-return": "error",
      "no-var": "error",
      eqeqeq: "error",
      "prefer-const": "error",
      "use-isnan": "error",
      "valid-typeof": "error",
    },
  },
];
