# First Night

First Night turns a discharge sheet into tonight's card, then checks the medicine bag against that sheet.

The sheet owns every dose, warning, and appointment. Code copies those lines. A bottle is a claim. If a line has no readable dose, the card leaves it off and asks a person to check it. A blurred or empty page is refused.

This demo uses made-up sheets. It does not diagnose, change a dose, or replace a clinician.

## Run

```bash
npm install
npm test
npm run eval
npm run dev
```

Open http://127.0.0.1:4177

## What to try

1. Heart sample, Heart sample photo, Heart sample PDF, or Scanned heart PDF. The night card lists furosemide 40 mg, lisinopril 10 mg, and metformin 500 mg, each with the sheet line.
2. Tilted heart photo and Dim heart photo. Deskew and OCR still quote the same three doses.
3. Bag tab. Load the sample bag, read the sample bottle photos, or read the sample bottle barcodes. Furosemide 20 mg is a different dose. Ibuprofen is listed under stop.
4. Read the barcode that disagrees with the label. The app chooses no dose.
5. Held-out brand names. Lasix 40 mg stays Lasix 40 mg. A furosemide 40 mg bottle can match that line. A 20 mg bottle cannot.
6. Incomplete dose. Lisinopril as directed is left off the card.
7. Unreadable page. The card is not built.
8. Eval. Held-out sheets are scored separately. Invented medicines and invented doses must be 0.

## How a decision is made

- A medicine line is kept only when it has a name, a dose number, and a unit.
- The night card quotes the sheet line. It does not rewrite the dose.
- Bag verdicts are MATCH, DIFFERENT DOSE, STOPPED, ALLERGY CONFLICT, DUPLICATE, EXPIRED, LABEL CONFLICT, NOT ON SHEET, MISSING FROM BAG, DOSE UNREADABLE, or UNREADABLE.
- A barcode may identify a sample package. The sheet still owns the prescribed dose.
- If a barcode and the printed label disagree, no dose is chosen.
- A brand name such as Lasix may match furosemide. The dose still has to match the sheet.
- Missed-dose advice appears only when the sheet has that line.
- See `THIRD_PARTY.md` for the libraries used to read PDFs, photos, and barcodes.

## Eval

Tuned sheets: `fixtures/tuned`.
Held-out sheets: `fixtures/held-out`.
`npm run eval` prints the score and exits non-zero if a medicine or dose was invented.
