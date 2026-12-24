# Travel Companion – PR-001 Baseline Preservation

## Purpose
This package starts v0.2 from the supplied original `index.html`. It preserves the original seven-screen UI, visual styling, labels, sample Goa trip and interaction model. The first technical change is extracting the original CSS and JavaScript and adding browser persistence for selected prototype state.

## What is preserved
- Original header, colours, typography, cards, spacing and responsive layout.
- Original desktop navigation and mobile bottom navigation.
- Home, My trip, Explore, Travel assistant, Trip retrospective, Travel memory and Give feedback.
- Original Goa sample trip and illustrative content.

## What is added
- CSS moved to `assets/css/styles.css`.
- Original application JavaScript moved to `assets/js/app.js`.
- Initial data contract and demo seed metadata.
- Versioned local browser storage foundation.
- Activity completion, saved places, assistant issue selection and memory approval persist in the same browser/device.

## Run locally
Open `index.html` in a modern browser. For the most reliable local testing, serve this folder with a simple local web server. No backend or external API is required.

## Data and privacy
Prototype state is stored in the browser's localStorage on the current device/browser only. It does not sync across devices and is not sent to a server. Do not store passwords, identity documents, payment data or sensitive personal information.

## Scope boundary
This is PR-001 foundation work, not the full v0.2 backlog. Editable trip/activity management, structured issue history, retrospective persistence, multiple approved memories, profile preferences and cloud sync remain subsequent work. No live AI, booking or payment integration is included.

## Git workflow
Create `feature/v0.2-foundation` from `main`, upload the extracted package preserving folder structure, test it, then open a Pull Request with base `main` and compare `feature/v0.2-foundation`. Do not merge until acceptance checks pass.
