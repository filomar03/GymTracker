# Tasks

## 1. Move the RIR label

- [x] 1.1 In `src/components/tracking-set-row.tsx`, stack the reps text and "RIR <n>" in a centred column between the "−" and "+" buttons, drop the label's left margin, and update the comments that say "by" or "right of" the reps; verify the existing set row and tracking screen tests pass
- [x] 1.2 Extend C-S10 to check that the label shares a column with the reps text, below it, and update its title and its entry in `guidelines/test catalog`; verify the test fails on the old layout and passes on the new one
- [x] 1.3 Update the RIR placement wording in `guidelines/SPEC-LLM-v2.md` to "directly below the reps"; verify with `grep -n "RIR" guidelines/SPEC-LLM-v2.md`

## 2. Verify

- [x] 2.1 Run `npm run lint`, `npx tsc --noEmit` and `npm test`, and report any failure
- [x] 2.2 Check the tracking screen on the emulator, on an open and a completed set: "RIR <n>" is centred under the reps number and the buttons look aligned
