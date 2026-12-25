# First Night

## The night after discharge

A family leaves hospital with a discharge sheet and a bag of bottles. The sheet is the plan. The bottles are what is actually in the house. On the first night, a wrong bottle or a guessed dose is the failure.

Forster and colleagues found adverse events in 19% of patients after discharge; 66% of those events were drug-related. AHRQ reported 13.9 readmissions per 100 hospital stays in 2016–2020. First Night does not try to be a medical chatbot. It quotes the sheet, then checks the bag against that sheet.

## What the code owns

- A medicine line is kept only when it has a name, one dose number, and a unit.
- A dose range, two strengths, a weight-based dose, or a comma that can be read two ways is refused. No dose is chosen.
- `0,125 mg` and `.125 mg` stay 0.125 mg. The proof checks that the kept number is its own token on the line.
- A medicine that matches a stop line, a hold line, or an allergy line on the same sheet is left off the card.
- A penicillin allergy also withholds amoxicillin and the other names in that family. Cephalexin is not treated as penicillin.
- A taper line or a rate such as mcg/hr chooses no dose.
- After the card is built, a proof checks that each kept name and dose number appear on the cited sheet line. If the proof fails, the card is refused.
- The night card copies the sheet line. It does not rewrite the dose.
- A line such as "Lisinopril as directed" is left off the card. No dose is guessed.
- A blurred or empty page is refused. The card is not built.
- A bottle is a claim. The verdict is MATCH, DIFFERENT DOSE, CONCENTRATION MISMATCH, FORM MISMATCH, ROUTE MISMATCH, FOOD CONFLICT, SCHEDULE CONFLICT, STOPPED, ALLERGY CONFLICT, DUPLICATE, EXPIRED, LABEL CONFLICT, NOT ON SHEET, MISSING FROM BAG, DOSE UNREADABLE, or UNREADABLE.
- A matching milligram number is not a match when concentration, form, route, food, or schedule disagrees with the sheet.
- A sheet that still has a line to check is not marked safe to follow.
- Missed-dose advice appears only when the sheet has that line.
- Timing chips copy phrases already on the sheet line, such as "once daily in the morning". They do not invent a clock time.
- OCR may repair a split unit such as "40 m g" into "40 mg". It does not change the number.
- A PDF text layer may be read. A scanned PDF is rendered and then OCR'd. The parser still decides.
- An example barcode may identify the package name and strength. The sheet still owns the prescribed dose.
- If the barcode and the printed label disagree, the board still shows the sheet dose and the app chooses no dose from the bottle.
- Tapping a card line keeps that dose on screen and opens the sheet source beside it.
- Brand names such as Lasix may match the generic name. The dose still has to match.
- An expiry before the sheet date is named. No replacement dose is chosen.
- The camera may capture a sheet or a bottle. The same reader and parser still decide.
- The reconciliation board keeps the sheet dose beside the bottle claim.
- Read-aloud speaks the quoted card lines only.

OCR, PDF text, speech, barcodes, and the camera may transcribe. RxNorm may name an ingredient. Code decides. The model is not asked to write the plan. A percent or a puff count stays in the written unit. It is not converted into milligrams.

## Eval

Tuned sheets live in `fixtures/tuned`. Held-out sheets live in `fixtures/held-out`. Challenge sheets live in `fixtures/challenge`. Unseen sheets live in `fixtures/unseen`. The scored sheets must invent no dose. The unseen table is published with its failures left visible.

`npm run eval` scores status, exact medicines, call-if counts, missed-dose presence, card citations, sheet proofs, and bag verdicts. Invented medicines and invented doses must be 0.

## How to use it

The public app is https://first-night.vercel.app

1. Photograph the sheet, upload a photo or PDF, or paste the discharge text.
2. The night card lists furosemide 40 mg, lisinopril 10 mg, and metformin 500 mg, each with the sheet line.
3. Check the bag. Furosemide 20 mg is a different dose. The board keeps the sheet dose.
4. The disagreeing barcode chooses no dose.
5. Incomplete dose leaves lisinopril off the card.
6. An unreadable page refuses the card.
7. The accuracy score shows the sheets kept aside.

This public app uses made-up example sheets. It does not diagnose, change a dose, or replace a clinician.
