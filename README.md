# First Night

First Night turns a discharge sheet into tonight's card, then checks the medicine bag against that sheet.

The sheet owns every dose, warning, and appointment. Code copies those lines. A bottle is a claim. If a line has no readable dose, the card leaves it off and asks a person to check it. A blurred or empty page is refused.

This demo uses made-up sheets. It does not diagnose, change a dose, or replace a clinician.

## The problem

A family leaves hospital with a discharge sheet and a bag of bottles. On the first night, a wrong bottle or a guessed dose is the failure. First Night is for that night. It quotes the sheet, then checks the bag.

## How AI is used

Reading and deciding are separate.

1. A photo, camera capture, or scanned PDF is read with Tesseract OCR. A text PDF is read with PDF.js. A bottle barcode is read with ZXing.
2. The parser keeps a medicine line only when it has a name, a dose number, and a unit.
3. The night card quotes those sheet lines. It does not rewrite a dose.
4. The bag check compares each bottle with the sheet and names the mismatch.

No model writes the plan. A barcode may identify a sample package. The sheet still owns the prescribed dose. If a barcode and the printed label disagree, no dose is chosen.

```mermaid
flowchart LR
  photo[Sheet photo or camera] --> ocr[Tesseract OCR]
  pdf[PDF] --> pdfjs[PDF.js text or page render]
  pdfjs --> ocr
  ocr --> parser[Sheet parser]
  typed[Pasted sheet text] --> parser
  parser --> card[Night card quotes the sheet]
  bottle[Bottle photo or barcode] --> read[OCR and ZXing]
  card --> bag[Bag check]
  read --> bag
  bag --> board[Sheet against the bag]
```

## Run

```bash
npm install
npm test
npm run eval
npm run dev
```

Open http://127.0.0.1:4177

## What to try

1. Run the judge demo. It reads the tilted heart photo, locks the 40 mg line, checks a wrong bag, refuses a disagreeing barcode, leaves an incomplete dose off, refuses an unreadable page, and runs the held-out eval.
2. Photograph the sheet with the camera, or open Heart sample photo, Tilted heart photo, Dim heart photo, Heart sample PDF, or Scanned heart PDF.
3. The night card lists furosemide 40 mg, lisinopril 10 mg, and metformin 500 mg, each with the sheet line. Tap a line to keep that dose on screen and show the sheet source beside it. Print the fridge card, or read the quoted lines aloud.
4. Bag tab. Load the sample bag, read the sample bottle photos, or read the sample bottle barcodes. Furosemide 20 mg is a different dose. Ibuprofen is listed under stop. The reconciliation board keeps the sheet dose beside the bottle claim.
5. Read the barcode that disagrees with the label. The board still shows the sheet dose. The app chooses no dose from the bottle.
6. Held-out brand names. Lasix 40 mg stays Lasix 40 mg. A furosemide 40 mg bottle can match that line. A 20 mg bottle cannot.
7. Incomplete dose. Lisinopril as directed is left off the card.
8. Unreadable page. The card is not built.
9. Eval. Held-out sheets are scored separately. Invented medicines and invented doses must be 0.

## How a decision is made

- A medicine line is kept only when it has a name, a dose number, and a unit.
- The night card quotes the sheet line. It does not rewrite the dose.
- Bag verdicts are MATCH, DIFFERENT DOSE, STOPPED, ALLERGY CONFLICT, DUPLICATE, EXPIRED, LABEL CONFLICT, NOT ON SHEET, MISSING FROM BAG, DOSE UNREADABLE, or UNREADABLE.
- A barcode may identify a sample package. The sheet still owns the prescribed dose.
- If a barcode and the printed label disagree, no dose is chosen.
- A brand name such as Lasix may match furosemide. The dose still has to match the sheet.
- Missed-dose advice appears only when the sheet has that line.
- Read-aloud speaks the quoted card lines only.
- See `THIRD_PARTY.md` for the libraries used to read PDFs, photos, and barcodes.

## Eval

Tuned sheets: `fixtures/tuned`.
Held-out sheets: `fixtures/held-out`.
`npm run eval` prints the score and exits non-zero if a medicine or dose was invented.

## Track

AI for Social Good. The first night home after discharge.
