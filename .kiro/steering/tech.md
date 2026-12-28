# Technology Stack

### Commands for the Skills

```yaml
# sdd-commands
targets:
  - name: python
    root: .
    include: ['rules/*.py', 'scripts/*.py']
    exclude: []
    coverage: [uv, run, pytest, --cov, --cov-report=term-missing, --cov-report=xml]
    coverage_report: reports/python/coverage.xml
    function_size: [uv, run, ruff, check, --select, 'C901,PLR0913,PLR0915,PLR1702']
    test: [uv, run, pytest, --junitxml=reports/python/junit.xml]
    junit: reports/python/junit.xml
    test_seconds: 30
  - name: web
    root: .
    include: ['web/js/**/*.js']
    exclude: ['web/js/main.js']
    coverage: [npm, run, coverage]
    coverage_report: reports/web/lcov.info
    mutation: [npm, run, mutation]
    function_size: [npx, eslint, web/js]
    test: [npm, test, --, --reporter=default, --reporter=junit, --outputFile.junit=reports/web/junit.xml]
    junit: reports/web/junit.xml
    test_seconds: 30

behavior:
  tests:
    - name: python
      root: .
      include: ['tests/python/test_*.py']
      helpers: ['tests/python/**']
      setup: [[uv, sync, -q], [npm, ci]]
      command: [uv, run, pytest, -q, '{files}']
      timeout_seconds: 600
    - name: web
      root: .
      include: ['tests/web/**/*.test.js']
      helpers: ['tests/web/**', 'tests/node.d.ts']
      setup: [[npm, ci]]
      command: [npx, vitest, run, '{files}']
      timeout_seconds: 600
  exclude: []
```
