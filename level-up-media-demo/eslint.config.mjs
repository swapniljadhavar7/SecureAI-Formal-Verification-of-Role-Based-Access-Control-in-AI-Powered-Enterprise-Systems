import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Working material, not project source: throwaway verification scripts
    // and any code staged here while it's being ported in.
    "scratchpad/**",
    // Design handoffs: someone else's reference build, kept to compare
    // against. Its bundled support script is not ours to fix.
    "docs/**",
  ]),
  {
    rules: {
      // A leading underscore is how this codebase says "deliberately
      // unused" -- a destructured field being dropped, a parameter kept to
      // hold its position. Without this the convention reads as an error
      // and the fix is to delete something that was left on purpose.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
    },
  },
]);

export default eslintConfig;
