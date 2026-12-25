# First Night — ForgeHacks December 2026 draft

Track: AI for Social Good

Live app: https://first-night.vercel.app

Public repository: https://github.com/SandeepMadhavarapu/NIGHT

A current 74-second demo film of the live app exists locally. It still needs a public YouTube or Vimeo link.

## Short description

A family photographs the discharge sheet and the medicine bag. The sheet owns every dose. Code checks the bag. Nothing is guessed.

## Problem and users

The first night home after hospital is when a wrong bottle or a guessed dose does the harm. First Night is for the patient and the family member holding the papers.

## Technical approach and AI use

Tesseract OCR, PDF.js, speech recognition, and ZXing may transcribe a page or a bottle. RxNorm may name an ingredient or an NDC package. The parser keeps a medicine only when the name, dose number, and unit are on the sheet line. A percent or a puff count stays in the written unit. Teach-back, translation, pharmacist questions, and the packet cannot add a dose.

## Impact

The card quotes the sheet. The bag check names a wrong dose, a stopped medicine, an allergy match, or a missing bottle. The app does not diagnose or replace a clinician.

## What was built during the event

First Night was built for this event. The public app, parser, bag check, proof, unseen-sheet table, ingredient matching, and pharmacist packet are the submission.

## Still needed from the team

- Current student eligibility
- A public demo video of 3 minutes or less
- The Devpost submission before 27 Dec 2026, 12:00 PM ET
