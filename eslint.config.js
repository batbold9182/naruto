// One lint config for the whole monorepo. Formatting is Prettier's job (eslint-config-prettier turns off style rules).
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["**/node_modules/**", "**/dist/**", "database/migrations/**", "model/**", "frontend/public/models/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Allow intentionally unused args/vars when prefixed with _
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      // Type-only imports keep runtime imports honest (matches verbatimModuleSyntax)
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      eqeqeq: ["error", "always"],
      "no-console": "off",
    },
  },
  // Names: camelCase, with PascalCase for types and React components and UPPER_CASE for fixed constants
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "default", format: ["camelCase"], leadingUnderscore: "allow" },
        { selector: "import", format: ["camelCase", "PascalCase", "UPPER_CASE"] },
        { selector: "variable", format: ["camelCase", "PascalCase", "UPPER_CASE"], leadingUnderscore: "allow" },
        { selector: "function", format: ["camelCase", "PascalCase"] },
        { selector: "typeLike", format: ["PascalCase"] },
        // Keys can be ids or names from elsewhere: a jutsu ("mud_flow"), a keyboard key ("Digit1")
        { selector: ["objectLiteralProperty", "objectLiteralMethod"], format: null },
        { selector: "typeProperty", modifiers: ["requiresQuotes"], format: null },
      ],
    },
  },
  // Node code
  {
    files: ["server/**/*.ts", "database/**/*.ts", "scripts/**/*.{js,mjs}", "*.config.{js,ts}"],
    languageOptions: { globals: globals.node },
  },
  // Browser code
  {
    files: ["frontend/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  // Dev tools (frontend/src/dev) are loaded only through `import()` behind import.meta.env.DEV, so they stay out
  // of production builds. A static import from game code would ship them: forbid it.
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    ignores: ["frontend/src/dev/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["./dev", "./dev/*", "../dev", "../dev/*", "**/dev/**"],
              message: "Dev tools load only via import() behind import.meta.env.DEV.",
            },
          ],
        },
      ],
    },
  },
  // Tests may use non-null assertions and casts freely
  {
    files: ["**/*.test.ts"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },
  prettier,
);
