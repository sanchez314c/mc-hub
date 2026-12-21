# Version Pins

Dependencies intentionally held below latest major version, with rationale.

| Package | Pinned At | Latest | Reason |
|---------|-----------|--------|--------|
| react | 18.x | 19.x | React 19 breaks forwardRef patterns, changes hook semantics. Upgrade is a dedicated effort. |
| react-dom | 18.x | 19.x | Must match React version. |
| @types/react | 18.x | 19.x | Must match React version. |
| @types/react-dom | 18.x | 19.x | Must match React version. |
| tailwindcss | 3.x | 4.x | Tailwind 4 removes JS config files entirely, requires CSS-first configuration. Full migration needed. |
| typescript | 5.x | 6.x | TypeScript 6 is newly released with breaking type changes. Wait for ecosystem stabilization. |
| vite | 5.x | 8.x | Vite 8 has breaking plugin API. electron-vite 2.x requires Vite 5. |
| electron-vite | 2.x | 5.x | electron-vite 5 requires Vite 8. Staying on 2.x with Vite 5. |
| @vitejs/plugin-react | 4.x | 6.x | v6 requires Vite 8. Staying on 4.x with Vite 5. |

## Upgrade Path

When ready to upgrade the React/Vite stack:
1. Upgrade Vite 5 → 8 + electron-vite 2 → 5 + @vitejs/plugin-react 4 → 6 together
2. Upgrade React 18 → 19 + types (separate PR, test all components)
3. Migrate Tailwind 3 → 4 (rewrite config to CSS directives, separate PR)
4. Upgrade TypeScript 5 → 6 after ecosystem settles

Each is a distinct effort. Do not combine.
