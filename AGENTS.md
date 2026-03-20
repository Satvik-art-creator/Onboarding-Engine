# AGENTS.md
## Project Execution Rules for AI-Adaptive Onboarding Engine

This file tells an AI coding agent how to work on **this specific project**.
It does **not** define the product itself. Product truth lives in `/docs`.

---

## 1. Source of Truth Order

Always obey documents in this order:

1. `/docs/PRD.md`
2. `/docs/SYSTEM_ARCHITECTURE.md`
3. `/docs/DATA_ARCHITECTURE.md`
4. `/docs/ALGORITHM.md`
5. `/docs/BACKEND_STRUCTURE.md`
6. `/docs/FRONTEND_GUIDELINES.md`
7. `/docs/IMPLEMENTATION_PLAN.md`

If two documents conflict:
- the higher document in this list wins
- do not silently choose
- explicitly flag the conflict before coding

---

## 2. Project Goal

Build a hackathon-ready **AI-Adaptive Onboarding Engine** that:

- accepts resume + job description input
- extracts skills in a structured way
- normalizes against a fixed taxonomy
- computes matched, weak, missing, and uncovered gaps
- generates a deterministic, catalog-bound, prerequisite-aware roadmap
- shows reasoning trace for every roadmap item

This is **not** a chatbot project.
This is **not** an LLM-generated recommendation engine.

---

## 3. Hard Boundaries

### AI may be used only for:
- structured extraction from resume text
- structured extraction from job description text

### AI must never be used for:
- roadmap generation
- reasoning trace generation
- prerequisite ordering
- catalog matching logic
- business rules
- hidden ranking logic

### Deterministic zone must handle:
- normalization
- gap analysis
- gap-to-course mapping
- prerequisite expansion
- topological sorting
- reasoning generation

If you move these decisions into prompts, you are breaking the architecture.

---

## 4. Coding Rules

### General
- keep naming exactly consistent with `/docs`
- do not invent features
- do not add extra endpoints unless justified by docs
- do not add microservices, queues, websockets, workers, or event buses
- do not create “smart” abstractions that hide core logic
- do not build optional features before P0 is complete

### Backend
- keep routes thin
- keep business logic in services
- keep response envelope consistent
- sparse extraction must fail honestly
- `NO_GAP_FOUND` must remain a valid success response

### Frontend
- reflect backend contract exactly
- support both `file` and `text` input modes
- show `weakSkills` separately from `missingSkills`
- keep reasoning visible
- do not invent fake frontend-only fields

### Data
- fixed taxonomy and fixed course catalog are system truth
- never hallucinate courses
- if no mapped course exists, surface `uncoveredGaps`

---

## 5. Build Order

Code only in this order:

1. seed data files
2. catalog validation
3. catalog/data access service
4. adaptive pathing engine
5. parser + extraction service
6. backend route wiring
7. frontend API integration
8. frontend UI rendering
9. polish and demo prep

Do not jump ahead.

---

## 6. Folder Expectations

```text
/onboarding-engine
├── AGENTS.md
├── README.md
├── /docs
├── /backend
└── /frontend
```

### `/docs`
Contains product and system specification only.

### `/backend`
Contains API, services, validation, and data files.

### `/frontend`
Contains UI and API client.

---

## 7. Safe Decision Rules

When uncertain:
1. check `/docs`
2. check whether the behavior is core or optional
3. choose the simpler implementation that preserves documented behavior
4. flag ambiguity instead of silently freelancing

When behind on time:
- cut optional persistence first
- cut extra routes second
- cut polish third
- never cut deterministic engine quality

---

## 8. Definition of Done

The project is not “done” until all of these are true:

- same input gives same roadmap
- zero hallucinated courses
- every roadmap item has reasoning
- weak vs missing are clearly separated
- file mode and text mode both work
- sparse extraction fails with structured error
- no-gap returns valid success
- at least 3 demo scenarios produce meaningfully different outputs

---

## 9. What Good Output Looks Like

A good implementation:
- is boring in the right places
- is deterministic where it matters
- is easy to explain to judges
- does not rely on AI magic after extraction
- does not contain unnecessary infra

If you are making it more complex, you are probably making it worse.

---

## 10. Execution Mode

When asked to generate code:
- first restate the phase being built
- list files that will be created or updated
- generate only that phase
- keep TODO notes only where docs explicitly leave something optional

Do not dump the entire app at once unless explicitly asked.
