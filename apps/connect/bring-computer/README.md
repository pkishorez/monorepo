# @kestack/connect-bring-computer

How to bring a Computer to Connect: the picture, the command to run there, and
whether it is here yet

## Big picture

An account with no Computer sees this in the Cloud UI, before any Connect UI
runs. One with a Computer sees it in the Connect UI, to add another. Both draw
the one `BringComputer`, so it lives beside them.

```tsx
<BringComputer
  which="first"
  email="ada@kestack.dev"
  arrived={null}
  problem={null}
/>
```

- The picture has three phases: it waits, it listens once the command was
  copied, and it lands when `arrived` names the Computer.
- Under reduced motion it stands still, and still says the same.
- The app that draws it lists `src/` as a Tailwind `@source`.
