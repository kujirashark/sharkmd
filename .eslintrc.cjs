module.exports = {
  root: true,
  env: { browser: true, es2022: true, node: true },
  extends: ['eslint:recommended', 'plugin:react-hooks/recommended'],
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
  ignorePatterns: ['dist', 'node_modules', 'src-tauri'],
  rules: { 'no-console': ['warn', { allow: ['warn', 'error'] }] },
  // core 的这两条规则会把 TS 类型声明、接口方法签名、全局类型名误判为
  // 未使用 / 未定义；同类检查已由 tsc --noEmit 的 strict +
  // noUnusedLocals / noUnusedParameters 覆盖，避免重复且错误的告警。
  overrides: [
    {
      files: ['**/*.ts', '**/*.tsx'],
      rules: { 'no-unused-vars': 'off', 'no-undef': 'off' },
    },
  ],
};
