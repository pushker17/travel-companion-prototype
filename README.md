# Travel Companion – PR-001 Foundation

Incremental refactor based on the `index.html` supplied for the existing prototype.
The seven existing navigation areas and sample content are retained.

## Package contents
- `index.html`: existing page shell, now loading external CSS and JavaScript.
- `assets/css/styles.css`: extracted stylesheet.
- `assets/js/app.js`: existing prototype logic, with local persistence hooks where the
  existing function signatures matched the supplied source.
- `assets/js/data/`: starter schema, demo metadata and storage helper.
- `docs/PR-001-TEST-CHECKLIST.md`: smoke-test checklist.

## Install into GitHub
1. Open the repository and create branch `feature/v0.2-foundation` from `main`.
2. Extract this ZIP on your computer.
3. In the feature branch, upload the extracted folder contents to the repository root.
   Preserve the directory structure and replace the existing `index.html`.
4. Commit with message: `PR-001: modularise frontend and add browser persistence`.
5. Open **Pull requests → New pull request**.
6. Set **base = main** and **compare = feature/v0.2-foundation**.
7. Review and test the branch before merging.

Upload the extracted files, not the ZIP itself. Do not commit directly to `main`.

## Local testing
Use a local static server such as VS Code Live Server. Browser security may block ES
module imports when opening the page directly using a `file://` URL.

## Data and limitations
Prototype state is stored in the current browser/device only. Clearing site data may
remove it. Do not enter passwords, identity documents, payment details or sensitive
personal information. No cloud sync, authentication, live AI, maps, bookings or
payments are included. Full trip/activity CRUD and full issue-resolution history remain
future backlog work.
