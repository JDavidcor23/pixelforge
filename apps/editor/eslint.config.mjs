// AGENTS.md "Core rules" as lint rules, so CI enforces them instead of prose.
// This file is a referee file (factory/referee.json): agents must not weaken it.
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const STORE_FROM_JSX = {
  group: ["**/stores", "**/stores/*", "@/stores", "@/stores/*"],
  allowTypeImports: true,
  message: "AGENTS.md: the store is consumed only from hooks (use*.hook.ts), never from JSX files.",
};

const NEXT_IN_EDITOR = {
  group: ["next", "next/*"],
  message: "AGENTS.md: apps/editor is a Vite SPA. Use react-router-dom for navigation and plain <img> for images.",
};

const LOCATION_MESSAGE = "AGENTS.md: never use window.location. Use react-router-dom's useNavigate / Link.";

const HEX_MESSAGE = "AGENTS.md / DESIGN.md: no hardcoded hex. Use a design token.";

const BASE_SYNTAX = [
  {
    selector: "ExpressionStatement[directive='use client']",
    message: "AGENTS.md: 'use client' does nothing in apps/editor (no RSC). Remove it.",
  },
  {
    selector: "JSXAttribute[name.name='style'] > JSXExpressionContainer > ObjectExpression > Property[value.type='Literal']",
    message: "AGENTS.md: no inline styles. Static values go in Tailwind classes; style={} is only for dynamic canvas values.",
  },
  { selector: "JSXAttribute[name.name='className'] Literal[value=/#[0-9a-fA-F]{3,8}\\b/]", message: HEX_MESSAGE },
  { selector: "JSXAttribute[name.name='className'] TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b/]", message: HEX_MESSAGE },
  {
    // Reading window.location.origin (e.g. an OAuth redirect URL) is not navigation; anything else is.
    selector: ":matches(:not(MemberExpression), MemberExpression[property.name!='origin']) > MemberExpression[object.name='window'][property.name='location']",
    message: LOCATION_MESSAGE,
  },
];

export default defineConfig([
  globalIgnores(["node_modules/**", "dist/**", "bench/**", "dev/**", "public/**"]),
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parser: tseslint.parser,
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser },
    },
    plugins: { "@typescript-eslint": tseslint.plugin, "react-hooks": reactHooks },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "no-console": ["error", { allow: ["error"] }],
      "no-restricted-globals": ["error", { name: "location", message: LOCATION_MESSAGE }],
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "no-restricted-imports": ["error", { patterns: [NEXT_IN_EDITOR] }],
      "no-restricted-syntax": ["error", ...BASE_SYNTAX],
    },
  },
  {
    // Browser code reads env through import.meta.env.VITE_*; api/ (Vercel Functions) may use process.env.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...BASE_SYNTAX,
        {
          selector: "MemberExpression[object.name='process'][property.name='env']",
          message: "AGENTS.md: apps/editor reads env through import.meta.env.VITE_*, never process.env.",
        },
      ],
    },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: ["**/*.test.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [NEXT_IN_EDITOR, STORE_FROM_JSX] }],
    },
  },
  {
    // Tests and benches may log and use loose fixtures.
    files: ["**/*.test.{ts,tsx}", "**/*.bench.{ts,tsx}", "src/test/**"],
    rules: {
      "no-console": "off",
    },
  },
]);
