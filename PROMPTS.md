# Prompts

## Part 1: Planning with Claude (before Claude Code)

Before and during the implementation, I used a separate chat with Claude to analyse the assignment, compare design options and review each step. Claude also helped me draft many of the Claude Code prompts in Part 2.

This is a selection: the messages that shaped the plan, in order, translated from Spanish into English. The first one is a summary. Later design changes, which I found while testing by hand, are explained in the Claude Code prompts in Part 2.

### 1. Defining the project docs

> I explained my goal and shared the assignment requirements with Claude, and asked for help drafting two foundational documents:
>
> - `SPEC.md`: defines what we are building and why — scope, API contract, edge cases, UI behavior, design decisions, testing strategy, and the definition of done.
> - `CLAUDE.md`: defines how Claude Code should work — tech stack, commands, layer boundaries, and workflow. It is kept short because it loads in every session, and defers to `SPEC.md` for behavioral details.

**Produced:** the first drafts of `SPEC.md` and `CLAUDE.md`, and five decisions for me to confirm.

### 2. Confirming the five decisions

> 1. Since an intuitive interface is a requirement, I would like to use a calculator keypad. However, because well-tested functionality is also a priority—and I understand that a keypad adds significant complexity due to operator precedence and edge cases—I propose a middle ground: evaluating chained operations from left to right without operator precedence. I'd like to hear your thoughts on this compromise and how you would implement it before we lock it in.
> 2. I agree with the definition of percentage.
> 3. Working with `float64` sounds good to me.
> 4. Agreed on using a single endpoint.
> 5. Great, a single container.

**Produced:** the keypad with left-to-right chaining, instead of the form that Claude had proposed.

### 3. Before the first prompt

> Great—before building the first prompt, is there anything else I should consider?

**Produced:** a check of the tools, the visual rules in the spec, and criteria for reviewing the plan.

### 4. First prompt for Claude Code

> Great, now that I've validated everything and taken all of this into consideration, could you help me draft my first prompt for Claude Code?

**Produced:** the Plan Mode prompt in Part 2.

## Part 2: Claude Code

The Claude Code prompts, word for word, each with a note of what it produced.

### Step 1: plan and calculator package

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

### Step 2: HTTP layer and server

```text
Step 1 looks good. First commit Step 1 with a clear commit message, then proceed with Step 2 (HTTP layer and server), and stop for my review when it's done.
```

Produced: the step 1 commit, the `httpapi` package with its tests, the server command, and the API section of the README.

### Step 3: frontend project and result formatting

```text
Step 2 is reviewed and approved. I also ran the manual checks against the running server with curl (/health, a 200 calculation, a 422 division by zero, and a 400 missing operand) and everything worked as expected. Please commit Step 2 on feat/calculator-app with a clear commit message, then proceed with Step 3 (frontend project setup and result formatting) and stop for my review when it's done.
```

Produced: the step 2 commit, the React + TypeScript project with its test, lint and build commands, and `formatResult` with its tests.

### Step 4: reducer, number entry

```text
Step 3 looks good (including pinning TypeScript to 6.0, adding @testing-library/dom, and keeping JavaScript's notation for very large/small results). Please commit Step 3 on feat/calculator-app with a clear commit message, then proceed with Step 4 (reducer: number entry) and stop for my review.
```

Produced: the step 3 commit, and the number entry part of the keypad reducer with its tests.

### Step 5: reducer, operations and chaining

```text
Step 4 looks good. Both behaviors are confirmed: 0 then ± showing -0 (turning into -5 when typing 5), and the leading zero in 0.5 counting toward the 15-digit limit. Please commit Step 4 on feat/calculator-app with a clear commit message, then proceed with Step 5 (reducer: operations and chaining, including the 2 + 3 × 4 = walkthrough) and stop for my review.
```

Produced: the step 4 commit, and operators, `√`, `% of`, `=` and chaining in the keypad reducer with their tests.

### Step 6: reducer, errors and retry

```text
Step 5 looks good. Please commit Step 5 on feat/calculator-app with a clear commit message, then proceed with Step 6 (reducer: errors and retry, and updating SPEC.md with the √ error and 5xx decisions) and stop for my review.
```

Produced: the step 5 commit, error handling and retry in the keypad reducer with their tests, and two error rules in `SPEC.md`.

### Step 7: API client and hook

```text
Step 6 looks good, including the message "Cannot reach the server. Press the key again to retry." and the SPEC.md updates. Please commit Step 6 on feat/calculator-app with a clear commit message, then proceed with Step 7 (API client and useCalculator hook, and updating SPEC.md with the timeout decision) and stop for my review.
```

Produced: the step 6 commit, the `calculate` API client and the `useCalculator` hook with their tests, and the timeout rule in `SPEC.md`.

### Step 8: keypad and display

```text
Step 7 looks good. Please commit Step 7 on feat/calculator-app with a clear commit message, then proceed with Step 8 (UI: display and keypad wired to useCalculator) and stop for my review.
```

Produced: the step 7 commit, and the display and keypad components with a basic layout and tests for every key sequence in `SPEC.md` section 6.

### Step 8b: negative numbers

```text
This is step 8b, a design change to make before step 9. Read the current reducer and keypad first, and tell me briefly what has to change.

## Context

While testing step 8 by hand, I found two problems with negative numbers:
- I naturally typed "−" before the number, but "−" was disabled until a number was entered, and "±" only worked after it.
- "5 × − 3 =" silently became 5 − 3 = 2, because "−" replaced "×". The correct result is -15.

I compared four designs:

| Design | Decision | Reason |
|---|---|---|
| "±" only, also enabled before the number | Rejected | Users who type "−" first still fail, and 5 × − 3 still gives 2 |
| Contextual "−", without "±" | Rejected | Correct, but the sign of a typed number cannot be corrected without deleting it |
| "±" kept, and a leading "−" means 0 − X | Rejected on its own | Works at the start, but 5 × − 3 and 5 − − 3 still give wrong results |
| The last two combined | Chosen | Correct in every position, no blocked operators at the start, and "±" remains for corrections |

Accepted costs: starting with a negative number makes one extra API call (0 − X), and "−" behaves differently from the other operators straight after an operator.

## Rules

Main rule: if there is a number on the display, "−" subtracts. If a number is expected, "−" is its sign.

1. The initial 0 is a real operand. At the start and after C, every operator and √ are enabled, so "− 5" means 0 − 5.
2. After a number or a result, "−" is subtraction.
3. Straight after any operator, including + and −, "−" starts a negative second operand and the display shows "−". After a calculation error, it starts a new negative entry, while the other operators stay disabled.
4. "±" changes the sign of the number or result on the display. It has no effect on 0. It is disabled straight after an operator and while the entry is only "−".
5. Any operator other than "−" pressed straight after an operator replaces it, as now.

While the entry is only "−":
- "=" and "√" are disabled and no request is sent.
- A digit or the decimal point continues the entry. Backspace removes the sign.
- Pressing "−" again does nothing.
- If an operation is pending, any other operator replaces it and discards the sign.

Retry after a server failure must keep working exactly as it does now. The backend does not change.

## Layout

4 columns, 6 rows. C and ⌫ are two columns wide.

   C  C  ⌫  ⌫
   √  xʸ % of ÷
   7  8  9  ×
   4  5  6  −
   1  2  3  +
   ±  0  .  =

## Required sequences

Add these to SPEC.md section 6. Each needs a reducer test and a component test. Keep the existing "5 ± × 2 =" row.

- − 5 + 8 =        → 3, sending 0 − 5 and then -5 + 8
- × 5 =            → 0
- 5 × − 3 =        → -15
- 5 × 3 ± =        → -15
- 5 − − 3 =        → 8, sending subtract with b = -3
- 5 + − 3 =        → 2
- 2 + 3 = − 1 =    → 4
- 5 × − + 3 =      → 8
- − 9 √ =          → -3, because √ applies only to the 9
- 5 × − =          → "=" is disabled and no request is sent
- 8 ÷ 0 = − 5      → a new entry, -5

## Order of work

1. Update SPEC.md: the key rules and sequences in section 6, and a row in section 7 with the chosen design, the alternatives and the reasons above.
2. Update the reducer tests and confirm that the new ones fail.
3. Change the reducer and isKeyEnabled until they pass.
4. Update the keypad layout and the component tests.
5. Add a short "Negative numbers" entry to the design decisions in README.md: the problem I found by hand, the chosen rule, and why "±" remains.

If a rule conflicts with the current reducer, tell me before changing the design. Run the tests, lint and build, report the actual results, and stop for my review.
```

Produced: the negative number rules in `SPEC.md`, the reducer and its tests, and a README entry about the decision.

#### Step 8b: correction to ±

```text
Good work. I confirm the three behaviours you listed. One correction before committing: my rule that "±" has no effect on 0 was a mistake. "± 5" now gives 5 with no warning, and some users press "±" before the number.

New rule for "±":
- If the display shows exactly 0, or a number is expected after an operator, "±" starts a negative entry, and the display shows "-".
- If the entry is only "-", "±" removes the sign and returns to the previous state: 0, or waiting for a number.
- With any other number or result, it changes the sign, as now.
- After a calculation error, it starts a new negative entry, like "−".

Add these sequences to SPEC.md section 6, each with a reducer test and a component test:
- ± 5 × 2 =      → -10
- 5 × ± 3 =      → -15
- ± ± 5          → 5
- 5 × ± ± 3 =    → 15
- 8 ÷ 0 = ± 5    → a new entry, -5

Update the "±" rules in SPEC.md and the README if they no longer match. Update the tests first, then the reducer. Run the tests, lint and build, and report the actual results.

Then stop for my review. Once I approve, I want two commits: step 8 as I reviewed it, and then step 8b including this correction.
```

Produced: `±` also works before the number, in `SPEC.md`, the reducer, the tests and the README.

### Step 9: physical keyboard and announcements

```text
Approved. I accept the three behaviours as they are. Make the two commits, then start step 9. The physical "-" key must follow the same rules as the "−" key on the keypad. Stop for my review at the end of step 9.
```

Produced: the step 8 and 8b commits, physical keyboard support, and screen reader announcements for results and errors, with their tests.

#### Step 9: held keys and the = key

```text
Yes to both:
1. Ignore repeated keydown events for every key except digits and Backspace. A repeated Enter must still call preventDefault, so that holding it never clicks the focused button.
2. The physical "=" key works like Enter.

Add tests for both, including holding "-" after a number and holding Enter with a button focused. Update the keyboard rules in SPEC.md and README.md. Run the tests, lint and build, report the actual results, and stop for my review. Do not start step 10 yet.
```

Produced: held keys repeat only for digits and Backspace, and the physical `=` key works like Enter, with tests.

### Step 10: visual design

```text
I tested the physical keyboard by hand on a Spanish layout. "^" does not work there. Do not change the code: the xʸ button covers it. Document it as a known limitation in the keyboard sections of README.md and SPEC.md: "On some keyboard layouts, such as Spanish, the browser may not report ^ as a normal key. Use the xʸ button instead.
As for the rest,approved. Commit step 9, then start step 10. Showing an error must not move the keypad at any width, including 320 px. Keep it to CSS and small class changes, with no new dependencies. Stop for my review, and list what I should check by hand at 320 px and at desktop width.
```

Produced: the documented `^` limitation, the step 9 commit, and the visual design in `index.css`.

### Leading minus: a sign instead of a subtraction

```text
While testing by hand, I found that one of our negative number rules is confusing. "− 2 √" shows 1.414, because a leading "−" means 0 − 2 and √ applies only to the 2. This is what the spec says, but users see a negative number and expect its square root to fail.

New rule: when no operation is pending and the display shows 0 that is not a result, "−" starts a negative entry, exactly like "±". It no longer means 0 − X. Everything else stays the same:
- The other operators and √ are still enabled at the start.
- After any other number, or after a result (including 0), "−" subtracts.
- With a pending operation and a typed 0, "−" still subtracts.

Update these sequences in SPEC.md section 6, each with a reducer test and a component test:
- − 5 + 8 =        → 3, now with a single request: add, a = -5, b = 8
- − 9 √            → the NEGATIVE_SQUARE_ROOT message (replaces − 9 √ = → -3)
- 0 − 5            → -5
- 5 × 0 − 3 =      → -3, not -15
- 5 − 5 = − 3 =    → -3

Also remove every mention of 0 − X, its extra API call, and the difference between "− 9 √" and "± 9 √" from SPEC.md and README.md, and update the reasons in section 7. Do not edit earlier prompts in PROMPTS.md.

Update the tests first and confirm that they fail, then change the reducer. If a rule conflicts with the current state design, tell me before changing it. Run the tests, lint and build, report the actual results, and stop for my review. This will be its own commit.
```

Produced: `−` at the start is the sign of the number, in `SPEC.md`, the README, the reducer and the tests.

### Visual redesign: beige and pink palette

```text
Restyle the calculator with a warm beige and pink palette. This is a visual change only: do not change the reducer, the API client, the layout or any behaviour. Use CSS and small class changes, with no new dependencies or external fonts.

Define the colours as CSS custom properties in one place:

| Element | Background | Text | Hover background |
|---|---|---|---|
| Page | #E3DED3 | #2B2024 | |
| Card | #F5EDE4 | | |
| Display | #FBF9F5 | #2B2024 | |
| Digits and "." | #FFFFFF | #2B2024 | a slightly darker warm white |
| C and ⌫ | #EBD3D8 | #2B2024 | slightly darker |
| √, xʸ, % of, ± | #F2A9BC | #2B2024 | #EC94AB |
| ÷ × − + | #D81B5B | #FFFFFF | #BE144D |
| = | #FFB020 | #2B2024 | #F59F00 |

- Upper display line: #6B5D62. Error text: #B00020.
- Disabled keys: background #EFE8E1, text #8A7D80, no shadow and no hover effect.

Details:
- Keys: 12px rounded corners and a soft warm shadow. When pressed, they move down 1px and the shadow shrinks.
- Transitions of about 100ms, turned off with prefers-reduced-motion.
- Display: a subtle inner shadow, and tabular numbers.
- Operator symbols larger than the digits, so they look balanced.
- Focus ring: 3px solid #2B2024 with a 2px offset, visible on every key.
- Browser tab: the title "Calculator" and a simple SVG favicon in the same palette.

Keep what already works: no overflow at 320px, long numbers shrink instead of being cut off, and an error never moves the keypad.

Update the "Visual design" part of SPEC.md section 6. Run the tests, lint and build, report the actual results, and check 320px and desktop widths in the browser. Then stop for my review.
```

Produced: the new palette and key styles in `index.css`, the favicon, and the "Visual design" part of `SPEC.md`.

### Corrections, and backspace on a pending operator

```text
I tested both changes by hand and approve them, with two small corrections.

## Part 1: corrections and commits

1. Disabled keys: change the background to #E4D9CF and the text to #756A6D. Update the palette in SPEC.md. This belongs to the restyle commit.
2. SPEC.md section 7: I was wrong to ask you to remove every mention of 0 − X. Add it back as a rejected alternative, in one sentence: it was implemented and tested, but "− 2 √" showed 1.414, which was confusing. This belongs to the "−" rule commit.

Run the tests, lint and build. If they pass, make the three separate commits you suggested, in this order:
1. Step 10, the first visual design
2. The "−" rule
3. The beige and pink restyle

Show me the output of git log --oneline and git status. If anything fails, stop and tell me instead of continuing to part 2.

## Part 2: two small improvements

I found both while testing by hand. They go in a separate commit, after my review.

1. Backspace removes a pending operator. "−" after an operator is a sign, so "×" cannot be replaced by "−" directly. When an operator is pending and no second number has been entered, ⌫ removes the operator and the first operand returns to the display.
   - The returned number behaves like a result: a digit starts a new number, an operator continues from it, and it keeps its unrounded value.
   - If the entry is only "-", the first ⌫ removes the sign and the next one removes the operator.
   - ⌫ is enabled whenever there is an operator to remove. The physical Backspace key follows the same rule.
   - Retry after a server failure must keep working as it does now.

2. On the upper display line only, show a negative first operand in parentheses, such as "(-5) ×". The main line and the screen reader announcements do not change.

Update the rules in SPEC.md section 6 and add these sequences, each with a reducer test and a component test:
- 5 × ⌫ − 3 =          → 2
- 5 + 3 ⌫ ⌫            → 5, with nothing pending
- 5 × − ⌫ ⌫ − 3 =      → 2
- 5 + ⌫ 7              → a new entry, 7
- 2 + 3 × ⌫ × 4 =      → 20
- 1 ÷ 3 × ⌫ × 3 =      → 1
- − 5 ×                → the upper line shows (-5) ×

Update the tests first and confirm that the new ones fail, then change the code. If a rule conflicts with the current state design, tell me before changing it. Run the tests, lint and build, and report the actual results.

Then stop for my review. Do not commit part 2 and do not start Docker yet.
```

Produced: the three commits for step 10, the `−` rule and the restyle. Then backspace removes a pending operator, and the upper line shows negative operands in parentheses, with tests.

### Backspace returns a typed first operand as it was typed

```text
One correction to the backspace rule, found by hand. After "9", ⌫ deletes the digit, but after "9 × ⌫" it is disabled. That is inconsistent.

New rule: ⌫ undoes the last thing typed, and results cannot be edited. When ⌫ removes a pending operator:
- If the first operand was typed, it returns exactly as it was typed and can still be edited.
- If it was a result, including the intermediate result of a chain or of √, it returns as a result, as now.
- If it was the initial 0, the calculator returns to its initial state.

Store the minimum needed for this, such as the typed text next to the first operand. Chaining must keep using the unrounded value, and retry after a server failure must not change.

Update the rules in SPEC.md section 6 and these sequences, each with a reducer test and a component test:
- 9 × ⌫ ⌫          → 0
- 1 2 + ⌫ ⌫        → 1
- 5 + ⌫ 7          → 57 (replaces the row that expected 7)
- 1 . 5 0 × ⌫      → 1.50
- 2 + 3 × ⌫        → 5, and ⌫ is then disabled
- × ⌫ − 5          → the entry -5, with no request

The other backspace sequences must still pass. Update the tests first and confirm that the new ones fail, then change the reducer. Run the tests, lint and build, and report the actual results.

If the previous backspace change is not committed yet, they can share one commit. Otherwise, make this a separate one. Stop for my review before committing.

Keep this simple. If it needs more than one new field in the state, or special cases in several places, stop and tell me: I would rather go back to ⌫ only editing digits.

After the tests pass, review calculatorReducer.ts as a strict reviewer would. Tell me about any duplicated conditions, unclear names or cases that could be merged, and suggest simplifications that do not change behaviour. Do not apply them until I approve. After this, the keypad behaviour is frozen.
```

Produced: backspace restores the typed first operand, with tests, and a review of the reducer with suggested simplifications.

### Step 11a: reducer refactor and Docker

```text
Approved. Commit the backspace change first.

Then apply suggestions 1, 2 and 3 as a separate refactor commit. Skip 4. The existing tests must pass without changing any expectation: if one needs to change, stop and tell me. Run the tests, lint and build before committing, then push the branch to GitHub. The keypad behaviour is now frozen.

Then start step 11a, Docker. Before writing the Dockerfile, tell me briefly how the Go server will serve the static files while unknown /api routes still return an error instead of index.html.

- Run the container as a non-root user.
- The server must still work in development, without the static folder.
- Keep the image small, and pin the base image versions to match the Go and Node versions of the project.

Build and run the image, test it with the UI and curl, including an unknown /api route, and report the actual results and the image size. Then stop for my review. Do not commit step 11a yet.
```

Produced: the backspace and refactor commits, pushed to GitHub. Then the `Dockerfile`, and static files served by the Go server, with tests.

### Step 11b: coverage, README and final check

```text
Approved. Commit step 11a and push. Then start step 11b, the last one.

README.md: the reviewer may only read this file, so make it short and easy to scan, in this order:
1. What the project is, in two sentences, and the quickest way to run it (Docker)
2. "Two behaviours to know": operations run left to right, so 2 + 3 × 4 = 20, and "% of" means 15 % of 200 = 30
3. Prerequisites, then how to run the backend and frontend in development
4. How to run the tests, with the coverage summary and a link to docs/coverage.md
5. API: one request and response example, one error example, and the table of error codes
6. Design decisions, each with its reason and its cost, linking to SPEC.md for details
7. Known limitations and possible improvements
8. How AI was used, linking to PROMPTS.md

The curl examples must work in Bash. Also give one example that works in Windows PowerShell, and test it.

docs/coverage.md: the real coverage of both layers from a fresh run, the commands to reproduce it, and an honest note on what is not covered and why.

Then check everything against the definition of done in SPEC.md section 10:
- Clone the branch into a new temporary folder and follow the README literally, in development mode and with Docker.
- Check that no secrets, build output or personal paths are in the repository.
- Check that SPEC.md, README.md and CLAUDE.md match the final code.

Report the actual result of each item, including anything that failed or that you could not check. Do not claim that anything was tested if it was not. Stop for my review before committing. Do not merge into main yet.
```

Produced: the step 11a commit, this README, `docs/coverage.md`, small updates to `SPEC.md` and `CLAUDE.md`, and a check of the definition of done from a fresh clone.

### Final changes: server limits and README

```text
I reviewed step 11b and approve it with these changes.

1. Backend, in its own commit: set ReadHeaderTimeout, ReadTimeout, WriteTimeout and IdleTimeout on the server, and limit the request body to 4 KB. A larger body returns 400 INVALID_REQUEST. Add a test for the limit, update SPEC.md, and remove this item from the README limitations.

2. README.md:
   - Add docs/screenshot.png below the first paragraph, with alt text.
   - Add a short "Project structure" section before "Design decisions": the main folders, one line each.
   - Add this as the first row of the design decisions:
     Decision: Chained operations run from left to right
     Reason: Familiar from basic calculators, needs no expression parser, and keeps one operation per request
     Cost: 2 + 3 × 4 gives 20, while calculators with precedence give 14
   - Add -H 'Content-Type: application/json' to the curl examples and test them again.
   - Replace the first paragraph of "How AI was used" with:
     "I used Claude in two ways. In a chat, I analysed the assignment, drafted SPEC.md and CLAUDE.md, and compared design options. Then Claude Code wrote the code, the tests and most of the documentation, following a plan I approved. The work was split into small steps, and I reviewed each one before it was committed."

Run all the tests, linters and builds, rebuild the Docker image, and update docs/coverage.md if the numbers changed. Report the actual results. If everything passes, commit the backend change and the documentation separately, and push. Do not merge into main.
```

Produced: server timeouts and a 4 KB request limit with a test, and the final version of the README.

### Planning messages from the chat

```text
Insert the content of prompts-chat.md into PROMPTS.md, after its title and before the first Claude Code prompt. Do not change its wording. Then put the existing Claude Code prompts under the heading "## Part 2: Claude Code", and adjust their heading levels if needed without changing their text.

If the current introduction of PROMPTS.md contradicts Part 1, for example by saying that every prompt is word for word, move that statement to Part 2.

In README.md, replace the last line of "How AI was used" with:
"[PROMPTS.md](PROMPTS.md) has the Claude Code prompts, word for word, and a translated selection of the planning messages from the chat."

Then delete prompts-chat.md, show me the diff, and stop for my review before committing.
```

Produced: Part 1 of this file, and the last line of the README.

The remaining administrative prompts, such as merging and ticking the last box, are not included.
