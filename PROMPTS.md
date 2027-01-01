# Prompts

The prompts used to build this project, word for word, each with a note of what it produced.

## Step 1: plan and calculator package

```text
Read SPEC.md and CLAUDE.md in full before anything else, then check what already exists in the repository. Do not write any code yet: I want an implementation plan to review.

Start with a short review of the spec. List any contradictions, gaps or risks you find, each with a recommended solution. If something would change the plan, ask me instead of assuming. If the spec is clear, say so and do not invent problems.

Then propose a plan that follows these constraints:

1. Order: backend first (calculator package, then HTTP layer), then frontend (reducer, then API client and hook, then UI), then Docker, then coverage and README.
2. Each step is small enough for me to review in about 15 minutes, includes its own tests, and ends with something I can run.
3. The keypad reducer is designed and tested before any component is built.
4. Nothing outside SPEC.md is added.

For each step, give me:
- Its goal, in one sentence
- The files created or changed
- The tests, referring to the cases in SPEC.md sections 5 and 6 that they cover
- The exact command or manual check that proves it works
- One concept I should understand before approving it

Before the steps, include these three designs, because the rest depends on them:
- The Go function signatures and error values of the calculator package
- The TypeScript types for the reducer's state and actions, with a walkthrough of `2 + 3 × 4 =` showing the state after each key and when the API is called
- How a network failure keeps the pending operation so it can be retried

End with a table that maps every case in sections 5 and 6 to the step that tests it, and with the steps you would cut first if time runs short.

After I approve the plan, implement only step 1 and stop for my review.
```

Produced: a spec review, an 11-step plan, and the Go `calculator` package with its tests.

## Step 2: HTTP layer and server

```text
Step 1 looks good. First commit Step 1 with a clear commit message, then proceed with Step 2 (HTTP layer and server), and stop for my review when it's done.
```

Produced: the step 1 commit, the `httpapi` package with its tests, the server command, and the API section of the README.

## Step 3: frontend project and result formatting

```text
Step 2 is reviewed and approved. I also ran the manual checks against the running server with curl (/health, a 200 calculation, a 422 division by zero, and a 400 missing operand) and everything worked as expected. Please commit Step 2 on feat/calculator-app with a clear commit message, then proceed with Step 3 (frontend project setup and result formatting) and stop for my review when it's done.
```

Produced: the step 2 commit, the React + TypeScript project with its test, lint and build commands, and `formatResult` with its tests.

## Step 4: reducer, number entry

```text
Step 3 looks good (including pinning TypeScript to 6.0, adding @testing-library/dom, and keeping JavaScript's notation for very large/small results). Please commit Step 3 on feat/calculator-app with a clear commit message, then proceed with Step 4 (reducer: number entry) and stop for my review.
```

Produced: the step 3 commit, and the number entry part of the keypad reducer with its tests.

## Step 5: reducer, operations and chaining

```text
Step 4 looks good. Both behaviors are confirmed: 0 then ± showing -0 (turning into -5 when typing 5), and the leading zero in 0.5 counting toward the 15-digit limit. Please commit Step 4 on feat/calculator-app with a clear commit message, then proceed with Step 5 (reducer: operations and chaining, including the 2 + 3 × 4 = walkthrough) and stop for my review.
```

Produced: the step 4 commit, and operators, `√`, `% of`, `=` and chaining in the keypad reducer with their tests.

## Step 6: reducer, errors and retry

```text
Step 5 looks good. Please commit Step 5 on feat/calculator-app with a clear commit message, then proceed with Step 6 (reducer: errors and retry, and updating SPEC.md with the √ error and 5xx decisions) and stop for my review.
```

Produced: the step 5 commit, error handling and retry in the keypad reducer with their tests, and two error rules in `SPEC.md`.

## Step 7: API client and hook

```text
Step 6 looks good, including the message "Cannot reach the server. Press the key again to retry." and the SPEC.md updates. Please commit Step 6 on feat/calculator-app with a clear commit message, then proceed with Step 7 (API client and useCalculator hook, and updating SPEC.md with the timeout decision) and stop for my review.
```

Produced: the step 6 commit, the `calculate` API client and the `useCalculator` hook with their tests, and the timeout rule in `SPEC.md`.

## Step 8: keypad and display

```text
Step 7 looks good. Please commit Step 7 on feat/calculator-app with a clear commit message, then proceed with Step 8 (UI: display and keypad wired to useCalculator) and stop for my review.
```

Produced: the step 7 commit, and the display and keypad components with a basic layout and tests for every key sequence in `SPEC.md` section 6.
