---
name: react-typescript-engineering
description: Write strict TypeScript and idiomatic React 19 components, hooks, forms, and Zustand UI stores. Use when authoring components, types, schemas, or client state in src/.
---

# React & TypeScript Engineering

## When to Use

- Writing TypeScript types, DTOs, Zod schemas, custom hooks, or React components.
- Managing client-side UI state with Zustand or complex forms with React Hook Form.

## Workflow

1. **Strict Types Everywhere:** Never use `any`; prefer `unknown` with Zod parsing or discriminated unions for async/form states.
2. **Derive Types from Schemas:** Use `z.infer<typeof schema>` so runtime validation and compile-time types stay in sync.
3. **Minimal Client State:** Use Zustand (`src/features/*/store.ts`) strictly for client-side UI state (e.g., cart drawer open/close, local guest cart items). Never mirror server database tables in Zustand.
4. **Pure, Small Components:** Keep components single-purpose with explicit prop interfaces and shallow JSX nesting.

## Do / Don't

- **Do** handle loading, empty, error, success, and unauthorized UI states explicitly.
- **Do** clean up effects, subscriptions, and event listeners in `useEffect`.
- **Don't** suppress TypeScript errors with `@ts-ignore` or `as any`.
- **Don't** install TanStack Query unless a genuine client-side polling/infinite-cache requirement cannot be served by RSC + Server Actions.

## Example

```ts
// Discriminated union for Server Action results
export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };
```

## Official Documentation

- React Reference: https://react.dev/reference/react
- TypeScript Handbook: https://www.typescriptlang.org/docs/handbook/intro.html
- Zod: https://zod.dev/
