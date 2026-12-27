# First Night

[Launch First Night](https://first-night.vercel.app) · [ForgeHacks write-up](SUBMISSION.md) · [Dependencies](THIRD_PARTY.md)

**Try the 30-second demo.** Compare the 40 mg line with a 20 mg bottle, then find the bottle listed under STOP. This path uses prepared text. Try an example photo separately to see OCR and transcription review. Only use fictional documents. Uploads are processed on the server.

First Night turns a discharge sheet into tonight's card, then checks the medicine bag against that sheet.

The sheet owns every dose, warning, and appointment. Code copies those lines. A bottle is a claim. If a line has no readable dose, the card leaves it off and asks a person to check it. Unreadable text can be refused. A plausible recognition error can still pass, so compare the transcription with the original.

This public app uses made-up example sheets. It does not diagnose, change a dose, or replace a clinician.

## The problem

A family leaves hospital with a discharge sheet and a bag of bottles. On the first night, a wrong bottle or a guessed dose is the failure. First Night is for that night. It quotes the sheet, then checks the bag.

## How AI is used

Reading and deciding are separate.

1. A photo, camera capture, or scanned PDF is read with Tesseract OCR. Speech may transcribe a spoken sheet. A text PDF is read with PDF.js. A bottle barcode is read with ZXing. A real NDC may be named from RxNorm.
2. The parser keeps a medicine line only when it has a name, a dose number, and a unit.
3. The night card quotes those sheet lines. It does not rewrite a dose.
4. The bag check compares each bottle with the sheet and names the mismatch.

No model writes the plan. A barcode may identify an example package. The sheet still owns the prescribed dose. If a barcode and the printed label disagree, no dose is chosen.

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
npm run stress
npm run dev
```

Open http://127.0.0.1:4177

The public app is https://first-night.vercel.app

The public repository is https://github.com/SandeepMadhavarapu/NIGHT

## What to try

1. Photograph the sheet, upload a photo or PDF, or paste the discharge text. Example sheets are under the sheet form if you need a made-up page.
2. The night card lists furosemide 40 mg, lisinopril 10 mg, and metformin 500 mg, each with the sheet line. Tap a line to keep that dose on screen and show the sheet source beside it. Print the fridge card, or read the quoted lines aloud.
3. Check the bag. Photograph a bottle, upload a bottle photo, or paste the labels. Example bags are under the bag form. Furosemide 20 mg is a different dose. Ibuprofen is listed under stop. The reconciliation board keeps the sheet dose beside the bottle claim.
4. Read the barcode that disagrees with the label. The board still shows the sheet dose. The app chooses no dose from the bottle.
5. Brand-name sheet. Lasix 40 mg stays Lasix 40 mg. A furosemide 40 mg bottle can match that line. A 20 mg bottle cannot.
6. Incomplete dose. Lisinopril as directed is left off the card.
7. Dose range, two doses on one line, or two conflicting lines. No dose is chosen from those lines.
8. A medicine that is also listed under stop, or that matches an allergy line, is left off the card.
9. A 250 mg bottle does not match a sheet line that says 250 mg/5 ml.
10. A hold line stays on the card as stop. A taper or a rate such as 25 mcg/hr chooses no dose.
11. A penicillin allergy leaves amoxicillin off the card. Cephalexin is not treated as penicillin.
12. A bottle that disagrees on route, food, or tablet versus capsule is named. The sheet line stays.
13. Unreadable page. The card is not built.
14. Accuracy score. Sheets kept aside are scored separately. Invented medicines and invented doses must be 0. Every scored sheet must pass the proof that each kept dose is on its line.

## How a decision is made

- A medicine line is kept only when it has a name, one dose number, and a unit.
- A dose range, two strengths, a weight-based dose, a comma that can be read two ways, two doses on one line, or two conflicting lines for the same medicine leave that dose off the card.
- A leading decimal or a leading-zero comma decimal is read as the written fraction. `0,125 mg` stays 0.125 mg.
- A medicine that matches a stop line, a hold line, or an allergy line on the same sheet is left off the card.
- A penicillin allergy also withholds amoxicillin and the other names in that family. It does not withhold cephalexin.
- A taper line or a rate such as mcg/hr chooses no dose.
- The night card quotes the sheet line. It does not rewrite the dose.
- After the card is built, a proof checks that each kept name and dose number appear on the cited sheet line as their own tokens. If the proof fails, the card is refused.
- Bag verdicts are MATCH, DIFFERENT DOSE, CONCENTRATION MISMATCH, FORM MISMATCH, ROUTE MISMATCH, FOOD CONFLICT, SCHEDULE CONFLICT, STOPPED, ALLERGY CONFLICT, DUPLICATE, EXPIRED, LABEL CONFLICT, NOT ON SHEET, MISSING FROM BAG, DOSE UNREADABLE, or UNREADABLE.
- A matching milligram number is not enough when the sheet and the bottle disagree on concentration, form, route, food, or schedule.
- A sheet that still has a line to check is not marked safe to follow, even if the kept bottles match.
- A barcode may identify an example package. The sheet still owns the prescribed dose.
- If a barcode and the printed label disagree, no dose is chosen.
- A brand name such as Lasix may match furosemide. The dose still has to match the sheet.
- Missed-dose advice appears only when the sheet has that line.
- Read-aloud speaks the quoted card lines only.
- See `THIRD_PARTY.md` for the libraries used to read PDFs, photos, and barcodes.

## Eval

Tuned sheets: `fixtures/tuned`.
Held-out sheets: `fixtures/held-out`.
Challenge sheets: `fixtures/challenge`.
Unseen sheets: `fixtures/unseen`.
`npm run eval` prints the score and exits non-zero if a medicine or dose was invented. The challenge sheets were added after the first parser. The unseen table is published with its failures left visible.

## Track

AI for Social Good. The first night home after discharge.

## Reproducing the evidence

| Test | Observed result |
| --- | --- |
| 27 synthetic sheets, including 19 held aside | 27 expected statuses, 35/35 expected medicines, 27/27 citation checks |
| Bag comparisons | 28/28 expected verdicts |
| Eight additional sheets | Five ready, three flagged for review |
| Generated stress matrix | 240/240 ambiguous inputs withheld, 40/40 valid strengths retained |

The matrix crosses four names, five values and fourteen formats. The citation check accepts redundant fractional zeros while rejecting partial numbers. A separate proof check requires the value and unit to appear together. The generator is development data. Independent clinical testing remains outstanding.

### Image stress experiment

Run `python scripts/photo-bench.py > photos.json` with Pillow, DejaVu Sans and the English Tesseract CLI. Compare the expected and actual fields for exact transcription after trimming the output. With Tesseract 5.5.0, 20 synthetic pages per condition produced 20 clean matches, 20 tilted, 20 mildly blurred, 10 reduced-size and zero heavily blurred. A small image changed Prednisone to Pradrizone. These are 100 renders of 20 base pages. The experiment isolates the CLI engine and excludes the app's preprocessing and Tesseract.js worker. It does not measure deployed OCR accuracy.

A citation check only proves agreement with extracted text. Compare every line with the original before accepting. The review dialog is a user interface safeguard. Direct API calls cannot establish human review.
