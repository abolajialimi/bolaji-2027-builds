# Bolaji 2027 Builds

A year-long portfolio roadmap for shipping practical web and mobile products, learning in public, and building toward larger SaaS tools.

## Roadmap

| # | Project | Target | First release | Status |
|---|---|---|---|---|
| 01 | Calculator Suite | Q1 | Responsive website MVP | MVP built |
| 02 | SJT · Smoothies, Juices & Tea | All year; app in Q3 | Recipe blog MVP | MVP built · Q2 in progress |
| 03 | AI Passport Photo | Q2 | Photo preparation website MVP | MVP built · AI integration later |
| 04 | Health Companion | Q3-Q4 | Blood pressure diary and smoothie/veggie shop | Planned |
| 05 | Resume Builder | Q4 | Resume builder website MVP | MVP built |
| 06 | Property Management | Later | SaaS and companion app | Backlog |
| 07 | Personal Finance | Later | Mobile app | Backlog |
| 08 | AI Appointments CRM | Later | SaaS | Backlog |
| 09 | AI Document Automation | Later | SaaS | Backlog |

Quarterly targets describe intended focus, not a promise to ship every feature. Keep each release small enough to finish, test, and show.

## Working Principles

- Ship a useful, complete MVP before expanding scope.
- Design for accessibility, small screens, and real-world failure states from the first iteration.
- Keep user data private; collect only what a feature needs and make deletion/export expectations clear.
- Treat health and financial features as record-keeping and education, not professional diagnosis or advice.
- Make AI features reviewable: show sources or extracted values, allow correction, and require confirmation before consequential actions.
- Write down decisions, test important calculations, and keep a visible changelog as projects mature.
- Reuse proven components and patterns where they help, while keeping each project independently understandable.

## Project Index

1. [Calculator Suite](projects/01-calculator-suite/README.md) · [plan](projects/01-calculator-suite/PLAN.md) · [formulas and test vectors](projects/01-calculator-suite/SPEC.md)
2. [SJT · Smoothies, Juices & Tea](projects/02-smoothie-blog-app/README.md) · [plan](projects/02-smoothie-blog-app/PLAN.md)
3. [AI Passport Photo](projects/03-passport-photo/README.md) · [plan](projects/03-passport-photo/PLAN.md)
4. [Health Companion](projects/04-health-companion/README.md)
5. [Resume Builder](projects/05-resume-builder/README.md) · [plan](projects/05-resume-builder/PLAN.md)
6. [Property Management](projects/06-property-management/README.md)
7. [Personal Finance](projects/07-personal-finance/README.md)
8. [AI Appointments CRM](projects/08-ai-appointments-crm/README.md)
9. [AI Document Automation](projects/09-ai-document-automation/README.md)

Planning references: [ideas and rankings](docs/ideas.md), [skills map](docs/skills.md), [progress checkpoint](docs/progress.md), and [repository structure](STRUCTURE.md).

## Run the MVPs

Requires Node.js 20 or newer. From this repository root:

```sh
npm install
npm run dev:calculator
npm run dev:smoothie
npm run dev:passport
npm run dev:resume
```

Run one `dev` command at a time; Vite prints its local URL. To verify all four production builds, run `npm run build`.

## Suggested First Milestone

The first web MVPs are implemented in the four project folders above. The next milestone is user testing, refining the product details, and choosing a path to companion apps and the passport photo AI integration.