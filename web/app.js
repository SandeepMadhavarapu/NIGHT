const sheetText = document.querySelector("#sheet-text");
const bottleText = document.querySelector("#bottle-text");
const card = document.querySelector("#card");
const sheetStatus = document.querySelector("#sheet-status");
const verdicts = document.querySelector("#verdicts");
const evalGrid = document.querySelector("#eval-grid");
const evalFailures = document.querySelector("#eval-failures");
const sheetPreview = document.querySelector("#sheet-preview");
const ocrMeta = document.querySelector("#ocr-meta");
const bagSummary = document.querySelector("#bag-summary");
const sheetSource = document.querySelector("#sheet-source");
const sourcePanel = document.querySelector("#source-panel");
const fridgeFrame = document.querySelector("#fridge-frame");
const pipeline = document.querySelector("#read-pipeline");
const readText = document.querySelector("#read-text");
const reconcileBoard = document.querySelector("#reconcile-board");
const speakStatus = document.querySelector("#speak-status");
const cameraPanel = document.querySelector("#camera-panel");
const cameraVideo = document.querySelector("#camera-video");
const cameraCanvas = document.querySelector("#camera-canvas");
const cameraStatus = document.querySelector("#camera-status");
const cameraTitle = document.querySelector("#camera-title");

let currentSheet = "";
let currentReceipt = null;
let currentPacket = null;
let currentCard = [];
let currentSpoken = "";
let currentResult = null;
let currentQuestions = [];
let selectedLine = 0;
let pendingConflicts = [];
let cameraStream = null;
let cameraTarget = "sheet";
let sheetSourceKind = "typed";

document.querySelectorAll("[data-tab]").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

document.querySelectorAll("[data-sample]").forEach((button) => {
  button.addEventListener("click", async () => {
    const response = await fetch(button.dataset.sample);
    sheetText.value = await response.text();
    sheetSourceKind = "typed";
    sheetPreview.hidden = true;
    document.querySelector("#sheet-drop").classList.remove("has-preview");
    ocrMeta.hidden = true;
    readText.hidden = true;
    setPipeline("parse", "Pasted sheet text. The parser decides what the card may quote.");
    await buildCard();
  });
});

document.querySelectorAll("[data-photo]").forEach((button) => {
  button.addEventListener("click", async () => {
    showTab("sheet");
    sheetStatus.textContent = "Reading the sheet photo…";
    const response = await fetch(button.dataset.photo);
    const blob = await response.blob();
    await readSheetFile(blob);
  });
});

document.querySelectorAll("[data-pdf]").forEach((button) => {
  button.addEventListener("click", async () => {
    showTab("sheet");
    const response = await fetch(button.dataset.pdf);
    const blob = await response.blob();
    await readSheetFile(blob);
  });
});

bindDrop("#sheet-drop", "#sheet-photo", async (file) => {
  await readSheetFile(file);
});

bindDrop("#bottle-drop", "#bottle-photo", async (file) => {
  await addBottlePhoto(file);
});

document.querySelector("#build-card").addEventListener("click", buildCard);
document.querySelector("#print-card").addEventListener("click", () => window.print());
document.querySelector("#hero-camera").addEventListener("click", () => openCamera("sheet"));
document.querySelector("#hero-upload").addEventListener("click", () => {
  showTab("sheet");
  document.querySelector("#sheet-photo").click();
});
document.querySelector("#upload-sheet").addEventListener("click", () => document.querySelector("#sheet-photo").click());
document.querySelector("#upload-bottle").addEventListener("click", () => document.querySelector("#bottle-photo").click());
document.querySelector("#download-card").addEventListener("click", downloadCard);
document.querySelector("#download-receipt").addEventListener("click", downloadReceipt);
document.querySelector("#download-packet").addEventListener("click", downloadPacket);
document.querySelector("#speak-sheet").addEventListener("click", speakSheet);
document.querySelector("#card-language").addEventListener("change", changeCardLanguage);
document.querySelector("#check-teachback").addEventListener("click", checkTeachBack);
document.querySelector("#read-card").addEventListener("click", readCardAloud);
document.querySelector("#stop-read").addEventListener("click", stopReading);
document.querySelector("#camera-sheet").addEventListener("click", () => openCamera("sheet"));
document.querySelector("#camera-bottle").addEventListener("click", () => openCamera("bottle"));
document.querySelector("#camera-capture").addEventListener("click", captureCamera);
document.querySelector("#camera-cancel").addEventListener("click", closeCamera);

document.querySelector("#load-wrong-bag").addEventListener("click", async () => {
  pendingConflicts = [];
  bottleText.value = [
    "FUROSEMIDE 20 MG tablets",
    "LISINOPRIL 10 MG",
    "METFORMIN 500 MG",
    "IBUPROFEN 200 MG",
  ].join("\n");
  if (currentSheet || sheetText.value.trim()) await checkBag();
  else {
    verdicts.innerHTML = `<li class="verdict UNREADABLE"><strong>SHEET NEEDED</strong><div>Read the discharge sheet before checking the bag. The sheet owns every dose.</div></li>`;
    showTab("bag");
  }
});

document.querySelector("#load-bag-photos").addEventListener("click", async () => {
  pendingConflicts = [];
  const photos = [
    "/fixtures/photos/furosemide-20.png",
    "/fixtures/photos/lisinopril-10.png",
    "/fixtures/photos/metformin-500.png",
    "/fixtures/photos/ibuprofen-200.png",
  ];
  const lines = [];
  for (const path of photos) {
    const blob = await (await fetch(path)).blob();
    lines.push((await readPhoto(blob)).text.replace(/\s+/g, " ").trim());
  }
  bottleText.value = lines.join("\n");
  await checkBag();
});

document.querySelector("#load-bag-barcodes").addEventListener("click", async () => {
  pendingConflicts = [];
  const photos = [
    "/fixtures/photos/barcode-99999000101.png",
    "/fixtures/photos/barcode-99999000301.png",
    "/fixtures/photos/barcode-99999000401.png",
    "/fixtures/photos/barcode-99999000501.png",
  ];
  const lines = [];
  for (const path of photos) {
    const blob = await (await fetch(path)).blob();
    const bottle = await readBottlePhoto(blob);
    if (bottle.conflict) pendingConflicts.push(bottle);
    else if (bottle.bottleText) lines.push(bottle.bottleText);
  }
  bottleText.value = lines.join("\n");
  await checkBag();
});

document.querySelector("#load-label-conflict").addEventListener("click", loadLabelConflict);
document.querySelector("#load-route-bag").addEventListener("click", () => loadClaimBag("/fixtures/tuned/heart-night.txt", "FUROSEMIDE 40 MG apply to the skin"));
document.querySelector("#load-food-bag").addEventListener("click", () => loadClaimBag("/fixtures/tuned/heart-night.txt", "METFORMIN 500 MG empty stomach"));
document.querySelector("#load-capsule-bag").addEventListener("click", () => loadClaimBag("/fixtures/held-out/take-prefix.txt", "LISINOPRIL 10 MG capsules"));

document.querySelector("#check-bag").addEventListener("click", checkBag);
document.querySelector("#run-eval").addEventListener("click", runEval);

function showTab(name) {
  document.querySelectorAll(".rail-step").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === name);
  });
  document.querySelectorAll(".stage").forEach((panel) => panel.classList.add("hidden"));
  const stage = document.querySelector(`#${name}`);
  stage.classList.remove("hidden");
  stage.scrollIntoView({ behavior: "smooth", block: "start" });
}

function bindDrop(dropSelector, inputSelector, onFile) {
  const drop = document.querySelector(dropSelector);
  const input = document.querySelector(inputSelector);
  input.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (file) await onFile(file);
  });
  drop.addEventListener("dragover", (event) => event.preventDefault());
  drop.addEventListener("drop", async (event) => {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) await onFile(file);
  });
}

function showPreview(blob) {
  const drop = document.querySelector("#sheet-drop");
  if (!blob.type.startsWith("image/")) {
    sheetPreview.hidden = true;
    drop.classList.remove("has-preview");
    return;
  }
  sheetPreview.src = URL.createObjectURL(blob);
  sheetPreview.hidden = false;
  drop.classList.add("has-preview");
}

function setOcrMeta(confidence, source) {
  ocrMeta.hidden = false;
  if (source === "pdf-text") {
    ocrMeta.textContent = "PDF text was extracted. The card still quotes only parsed sheet lines.";
    return;
  }
  ocrMeta.textContent = `Photo read with OCR confidence ${Math.round(confidence)}. The card still quotes only parsed sheet lines.`;
}

function setPipeline(step, note) {
  const order = ["photo", "read", "parse", "card"];
  const active = order.indexOf(step);
  document.querySelectorAll(".pipeline").forEach((list) => {
    list.hidden = false;
    list.querySelectorAll("li").forEach((item) => {
      const index = order.indexOf(item.dataset.step);
      item.classList.toggle("done", index < active);
      item.classList.toggle("active", index === active);
    });
  });
  if (note) {
    ocrMeta.hidden = false;
    ocrMeta.textContent = note;
  }
}

function showReadText(text) {
  readText.hidden = !text;
  readText.textContent = text || "";
}

async function confirmRead(text, file) {
  const dialog = document.querySelector("#review");
  if (!text.trim() || dialog.open) return false;
  const image = document.querySelector("#review-photo");
  image.hidden = !file?.type.startsWith("image/");
  if (!image.hidden) image.src = URL.createObjectURL(file);
  dialog.returnValue = "cancel";
  document.querySelector("#review-text").value = text;
  dialog.showModal();
  await new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));
  if (!image.hidden) URL.revokeObjectURL(image.src);
  image.removeAttribute("src");
  return dialog.returnValue === "verified";
}

async function readSheetFile(file) {
  showTab("sheet");
  setPipeline("read");
  try {
    const pdf = file.type === "application/pdf" || file.name?.endsWith(".pdf");
    const result = pdf ? await readPdf(file) : await readPhoto(file);
    if (!await confirmRead(result.text || "", file)) {
      setPipeline("photo", "No new sheet accepted. Previous inputs are unchanged.");
      return;
    }
    showPreview(file);
    sheetSourceKind = pdf ? "pdf" : "ocr";
    sheetText.value = result.text;
    showReadText(result.text);
    setOcrMeta(result.confidence ?? 0, result.source);
    setPipeline("parse");
    await buildCard();
  } catch {
    showTab("sheet");
    setPipeline("photo", "Could not process this file. Retry or use a fictional sample.");
  }
}

async function addBottlePhoto(file) {
  const bottle = await readBottlePhoto(file);
  if (bottle.conflict) {
    pendingConflicts.push(bottle);
    bottleText.value = [bottleText.value.trim(), ""].filter(Boolean).join("\n");
    if (currentSheet || sheetText.value.trim()) await checkBag();
    else showTab("bag");
    return;
  }
  if (bottle.bottleText && !await confirmRead(bottle.bottleText, file)) return;
  if (bottle.bottleText) {
    bottleText.value = [bottleText.value.trim(), bottle.bottleText].filter(Boolean).join("\n");
  }
  if (currentSheet || sheetText.value.trim()) await checkBag();
  else showTab("bag");
}

async function readPhoto(file) {
  const imageBase64 = await blobToBase64(await preparePhoto(file));
  const response = await fetch("/api/ocr", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ imageBase64 }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The photo could not be read.");
  return { text: data.text || "", confidence: Number(data.confidence || 0) };
}

async function readPdf(file) {
  const pdfBase64 = await blobToBase64(file);
  const response = await fetch("/api/pdf", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pdfBase64 }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The PDF could not be read.");
  return data;
}

async function readBottlePhoto(file) {
  const imageBase64 = await blobToBase64(await preparePhoto(file));
  const response = await fetch("/api/bottle-photo", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ imageBase64 }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The bottle photo could not be read.");
  return data;
}

async function preparePhoto(file) {
  if (!file.type?.startsWith("image/") || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const longest = Math.max(bitmap.width, bitmap.height);
    const scale = longest > 1800 ? 1800 / longest : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    return blob || file;
  } catch {
    return file;
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function buildCard() {
  const submitted = sheetText.value;
  if (currentSheet && submitted !== currentSheet) {
    verdicts.innerHTML = "";
    bagSummary.hidden = reconcileBoard.hidden = true;
    bottleText.value = "";
    pendingConflicts = [];
  }
  const response = await fetch("/api/sheet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: submitted, source: sheetSourceKind }),
  });
  const data = await response.json();
  if (!response.ok || !data.result) throw new Error("Sheet request failed");
  if (submitted !== sheetText.value) return;
  currentSheet = submitted;
  const status = data.result.status;
  currentReceipt = data.receipt;
  currentPacket = data.packet;
  currentQuestions = data.questions || [];
  currentCard = data.card;
  currentSpoken = data.spoken || spokenFromCard(data.card);
  currentResult = data.result;
  const keptDose = (data.card || []).some((item) => item.doseLabel);
  const proofNote = !data.proof?.ok
    ? " Proof failed. No dose was kept."
    : keptDose
      ? " Each kept dose appears in the input text. Check it against the original."
      : " No dose was kept.";
  sheetStatus.textContent =
    status === "READY"
      ? `Night card built from the sheet.${proofNote}`
      : status === "CHECK"
        ? `Night card built. One or more lines need a person to check them.${proofNote}`
        : `${data.result.reason}${proofNote}`;
  sheetStatus.className = `status ${status}`;
  renderCard(data.card);
  document.querySelector("#card-language").value = "en";
  renderQuestions(currentQuestions);
  document.querySelector("#language-status").hidden = true;
  document.querySelector("#teachback-status").hidden = true;
  hideSheetSource();
  speakStatus.hidden = true;
  setPipeline("card");
  document.querySelectorAll(".pipeline li").forEach((item) => {
    item.classList.add("done");
    item.classList.remove("active");
  });
  showTab("night-card");
}

function hideSheetSource() {
  sourcePanel.hidden = true;
  fridgeFrame.classList.remove("source-open");
  card.querySelectorAll(".locked").forEach((item) => item.classList.remove("locked"));
}

function highlightSheetLine(lineNumber) {
  const lines = (currentSheet || sheetText.value).split("\n");
  sourcePanel.hidden = false;
  fridgeFrame.classList.add("source-open");
  sheetSource.innerHTML = lines
    .map((line, index) => {
      const text = escapeHtml(line || " ");
      return index + 1 === lineNumber ? `<span class="mark">${text}</span>` : text;
    })
    .join("\n");
  card.querySelectorAll("[data-line]").forEach((item) => {
    item.classList.toggle("locked", Number(item.dataset.line) === lineNumber);
  });
  sheetSource.querySelector(".mark")?.scrollIntoView({ block: "center" });
}

async function loadLabelConflict() {
  pendingConflicts = [];
  const blob = await (await fetch("/fixtures/photos/barcode-conflict.png")).blob();
  const bottle = await readBottlePhoto(blob);
  if (bottle.conflict) pendingConflicts.push(bottle);
  if (!(currentSheet || sheetText.value.trim())) {
    verdicts.innerHTML = `<li class="verdict UNREADABLE"><strong>SHEET NEEDED</strong><div>Read the discharge sheet before checking the bag. The sheet owns every dose.</div></li>`;
    bagSummary.hidden = true;
    reconcileBoard.hidden = true;
    showTab("bag");
    return;
  }
  if (!bottleText.value.trim()) {
    renderSummary({
      match: 0,
      differentDose: 0,
      stopped: 0,
      allergy: 0,
      expired: 0,
      notOnSheet: 0,
      missing: 0,
      duplicate: 0,
      safeToFollowSheet: false,
    }, pendingConflicts.length);
    renderBoard([], pendingConflicts.map(conflictBoardRow));
    verdicts.innerHTML = pendingConflicts
      .map((item) => `<li class="verdict LABEL_CONFLICT"><strong>LABEL CONFLICT</strong><div>${escapeHtml(item.detail)}</div></li>`)
      .join("");
    showTab("bag");
    return;
  }
  await checkBag();
}

async function loadClaimBag(sheetPath, bottleLine) {
  pendingConflicts = [];
  const response = await fetch(sheetPath);
  if (!response.ok) throw new Error("Example unavailable");
  sheetText.value = await response.text();
  sheetSourceKind = "typed";
  sheetPreview.hidden = ocrMeta.hidden = readText.hidden = true;
  document.querySelector("#sheet-drop").classList.remove("has-preview");
  await buildCard();
  bottleText.value = bottleLine;
  await checkBag();
}

async function checkBag() {
  const sheet = sheetText.value;
  if (sheet !== currentSheet && sheet.trim()) {
    verdicts.innerHTML = '<li class="verdict UNREADABLE">Rebuild the night card for the edited sheet before comparing labels.</li>';
    bagSummary.hidden = reconcileBoard.hidden = true;
    showTab("bag");
    return;
  }
  if (!sheet.trim()) {
    verdicts.innerHTML = `<li class="verdict UNREADABLE"><strong>SHEET NEEDED</strong><div>Read the discharge sheet before checking the bag. The sheet owns every dose.</div></li>`;
    bagSummary.hidden = true;
    reconcileBoard.hidden = true;
    showTab("bag");
    return;
  }
  const bottles = bottleText.value.split("\n").map((line) => line.trim()).filter(Boolean);
  if (bottles.length === 0 && pendingConflicts.length === 0) {
    verdicts.innerHTML = `<li class="verdict UNREADABLE"><strong>BOTTLE NEEDED</strong><div>Photograph a bottle, upload a photo, or paste a label before checking the bag.</div></li>`;
    bagSummary.hidden = true;
    reconcileBoard.hidden = true;
    showTab("bag");
    return;
  }
  const response = await fetch("/api/bag", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sheet,
      bottles,
      conflicts: pendingConflicts.map((item) => ({
        detail: item.detail,
        bottleText: item.ocrText || item.bottleText || "",
        medicineName: item.product?.name ?? null,
      })),
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    verdicts.innerHTML = `<li class="verdict UNREADABLE"><strong>UNREADABLE</strong><div>${escapeHtml(data.error)}</div></li>`;
    bagSummary.hidden = true;
    reconcileBoard.hidden = true;
    showTab("bag");
    return;
  }
  currentReceipt = data.receipt;
  currentPacket = data.packet;
  currentQuestions = data.questions || [];
  renderQuestions(currentQuestions);
  const conflictVerdicts = (data.verdicts || []).filter((item) => item.kind === "LABEL_CONFLICT");
  const bottleVerdicts = (data.verdicts || []).filter((item) => item.kind !== "LABEL_CONFLICT");
  renderSummary(data.summary, conflictVerdicts.length);
  renderBoard(data.board || boardFromVerdicts(bottleVerdicts), conflictVerdicts.map((item) => ({
    ...item,
    sheetDose: item.sheetLine?.text ?? "No dose chosen",
    sheetText: item.sheetLine?.text ?? "The barcode and the printed label disagree.",
    bagText: item.bottleText,
  })));
  verdicts.innerHTML = data.verdicts
    .map((item) => {
      const citeLine = typeof item.sheetLine === "number" ? item.sheetLine : item.sheetLine?.lineNumber;
      const citeText = typeof item.sheetLine === "number" ? item.sheetText : item.sheetLine?.text;
      const cite = citeLine
        ? `<span class="cite">Sheet line ${citeLine}: ${escapeHtml(citeText || "")}</span>`
        : "";
      return `<li class="verdict ${item.kind}"><strong>${escapeHtml(item.kind.replaceAll("_", " "))}</strong><div>${escapeHtml(item.detail)}</div>${cite}</li>`;
    })
    .join("");
  showTab("bag");
}

function renderSummary(summary, conflictCount = 0) {
  if (!summary) {
    bagSummary.hidden = true;
    return;
  }
  bagSummary.hidden = false;
  const follow = summary.safeToFollowSheet && conflictCount === 0 ? "Yes" : "No";
  const rows = [
    ["Match", summary.match],
    ["Different dose", summary.differentDose],
    ["Concentration mismatch", summary.concentrationMismatch ?? 0],
    ["Form mismatch", summary.formMismatch ?? 0],
    ["Schedule conflict", summary.scheduleConflict ?? 0],
    ["Route mismatch", summary.routeMismatch ?? 0],
    ["Food conflict", summary.foodConflict ?? 0],
    ["Stopped on sheet", summary.stopped],
    ["Allergy conflict", summary.allergy],
    ["Expired", summary.expired],
    ["Label conflict", conflictCount],
    ["Not on sheet", summary.notOnSheet],
    ["Missing from bag", summary.missing],
    ["Duplicate", summary.duplicate],

  ];
  bagSummary.innerHTML = `<h3>Bag summary</h3><p class="follow ${follow === "Yes" ? "yes" : "no"}">${follow === "Yes" ? "No conflicts detected in this example" : "Review with a pharmacist"}</p><dl class="summary-grid">${rows
    .map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`)
    .join("")}</dl>`;
}

function renderBoard(board, conflicts) {
  const rows = [...conflicts, ...board];
  if (rows.length === 0) {
    reconcileBoard.hidden = true;
    return;
  }
  reconcileBoard.hidden = false;
  reconcileBoard.innerHTML = `<h3>Sheet against the bag</h3><div class="board-head"><span>Sheet</span><span>Bag</span><span>Verdict</span></div>${rows
    .map((row) => {
      const line = row.sheetLine ? `Sheet line ${row.sheetLine}` : "No sheet line";
      return `<article class="board-row ${escapeHtml(row.kind)}"><div><strong>${escapeHtml(row.medicineName)}</strong><b>${escapeHtml(row.sheetDose)}</b><p>${escapeHtml(row.sheetText)}</p><span>${escapeHtml(line)}</span></div><div><p>${escapeHtml(row.bagText || "Not found in the bag")}</p></div><div><strong>${escapeHtml(String(row.kind).replaceAll("_", " "))}</strong><p>${escapeHtml(row.detail)}</p></div></article>`;
    })
    .join("")}`;
}

async function runEval() {
  const response = await fetch("/api/eval");
  const report = await response.json();
  const tiles = [
    ["Sheets scored", `${report.statusCorrect} of ${report.sheets}`],
    ["Sheets kept aside", `${report.heldOutStatusCorrect} of ${report.heldOutSheets}`],
    ["Medicines exact", `${report.medicineExact} of ${report.medicineExpected}`],
    ["Invented medicines", String(report.inventedMedicines)],
    ["Invented doses", String(report.inventedDoses)],
    ["Cards quote the sheet", `${report.cardsQuoteSheet} of ${report.sheets}`],
    ["Call-if counts", `${report.callIfExact} of ${report.sheets}`],
    ["Missed-dose presence", `${report.missedDoseExact} of ${report.sheets}`],
    ["Bag verdicts", `${report.bagVerdictsCorrect} of ${report.bagVerdicts}`],
    ["Sheet proofs", `${report.proofsOk} of ${report.sheets}`],
    ["Unseen sheets", String(report.unseenSheets ?? 0)],
    ["Unseen ready", String(report.unseenReady ?? 0)],
    ["Unseen invented doses", String(report.unseenInventedDoses ?? 0)],
  ];
  evalGrid.innerHTML = tiles
    .map(([label, value]) => `<article class="eval-tile"><span>${label}</span><strong>${value}</strong></article>`)
    .join("");
  evalFailures.innerHTML = report.failures.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  const unseen = document.querySelector("#unseen-table");
  unseen.hidden = false;
  unseen.innerHTML = `<h3>Unseen sheet table</h3><p>These sheets were written after the parser. Failures stay visible.</p>${(report.unseenFailures || [])
    .map((item) => `<article><strong>${escapeHtml(item.id)}</strong> · ${escapeHtml(item.status)}<p>${escapeHtml(item.note)}</p><p>${escapeHtml((item.medicines || []).join(", ") || "No medicine kept")}</p><p>${escapeHtml((item.problems || []).join(" | ") || "No refused line")}</p></article>`)
    .join("")}`;
  showTab("eval");
}

function downloadCard() {
  const text = currentCard
    .map((item) => {
      const dose = item.doseLabel ? ` ${item.doseLabel}` : "";
      const cite = item.citation ? ` (sheet line ${item.citation.lineNumber})` : "";
      return `${item.heading}${dose}: ${item.body}${cite}`;
    })
    .join("\n");
  downloadText("first-night-card.txt", text || "Build a card first.");
}

function downloadReceipt() {
  downloadText("first-night-receipt.json", JSON.stringify(currentReceipt ?? { error: "Build a card first." }, null, 2));
}

function downloadPacket() {
  downloadText("first-night-pharmacist-packet.txt", currentPacket?.text || "Build a card first.");
}

function renderQuestions(questions) {
  const box = document.querySelector("#question-list");
  if (!questions.length) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  box.hidden = false;
  box.innerHTML = `<h3>Ask the pharmacist</h3>${questions
    .map((item) => `<article><strong>${escapeHtml(item.heading)}</strong><p>${escapeHtml(item.body)}</p>${(item.quotes || []).map((quote) => `<p>${escapeHtml(quote)}</p>`).join("")}</article>`)
    .join("")}`;
}

async function changeCardLanguage() {
  const language = document.querySelector("#card-language").value;
  const status = document.querySelector("#language-status");
  if (!currentSheet) {
    status.hidden = false;
    status.textContent = "Build a card first.";
    return;
  }
  const response = await fetch("/api/translate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sheet: currentSheet, language }),
  });
  const data = await response.json();
  status.hidden = false;
  status.textContent = data.discarded
    ? "The translation changed a number, so the English card was kept."
    : "Quoted sheet lines stay in the sheet language. Headings follow the selected language. Dose numbers stay locked.";
  currentCard = data.items || currentCard;
  renderCard(currentCard);
}

function renderCard(items) {
  card.innerHTML = items
    .map((item) => {
      const chips = item.timing ? `<span class="time-chip">${escapeHtml(item.timing)}</span>` : "";
      const dose = item.doseLabel ? `<strong class="dose-hero">${escapeHtml(item.doseLabel)}</strong>` : "";
      const cite = item.citation ? `<span class="cite">Sheet line ${item.citation.lineNumber}</span>` : "";
      const line = item.citation ? ` data-line="${item.citation.lineNumber}"` : "";
      return `<li class="${escapeHtml(item.kind)}"${line}><span class="kind">${escapeHtml(item.heading)}</span>${dose}${chips}<div>${escapeHtml(item.body)}</div>${cite}</li>`;
    })
    .join("");
  card.querySelectorAll("[data-line]").forEach((item) => {
    item.addEventListener("click", () => {
      selectedLine = Number(item.dataset.line);
      highlightSheetLine(selectedLine);
    });
  });
}

async function checkTeachBack() {
  const status = document.querySelector("#teachback-status");
  status.hidden = false;
  if (!currentSheet || !selectedLine) {
    status.textContent = "Tap a quoted card line first.";
    return;
  }
  const response = await fetch("/api/teachback", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sheet: currentSheet,
      lineNumber: selectedLine,
      explanation: document.querySelector("#teachback-text").value,
    }),
  });
  const data = await response.json();
  status.textContent = data.detail || data.error || "The explanation could not be checked.";
}

function speakSheet() {
  const status = document.querySelector("#speech-status");
  status.hidden = false;
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) {
    status.textContent = "This browser cannot transcribe speech. Paste or photograph the sheet.";
    return;
  }
  const recognition = new Speech();
  recognition.lang = "en-US";
  recognition.onresult = async (event) => {
    const spoken = Array.from(event.results).map((result) => result[0].transcript).join(" ");
    if (!await confirmRead(spoken)) {
      status.textContent = "Transcription discarded.";
      return;
    }
    sheetText.value = [sheetText.value.trim(), spoken].filter(Boolean).join("\n");
    sheetSourceKind = "speech";
    status.textContent = "Speech was transcribed. Code still decides every dose.";
    await buildCard();
  };
  recognition.onerror = () => {
    status.textContent = "Speech was not transcribed. No dose was chosen.";
  };
  status.textContent = "Listening. Speech may transcribe. Code still decides.";
  recognition.start();
}

function downloadText(name, text) {
  const blob = new Blob([text], { type: "text/plain" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

function readCardAloud() {
  speakStatus.hidden = false;
  if (!currentSpoken) {
    speakStatus.textContent = "Build a card first.";
    return;
  }
  if (!window.speechSynthesis) {
    speakStatus.textContent = "This browser cannot read the card aloud.";
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(currentSpoken);
  utterance.rate = 0.94;
  utterance.onend = () => {
    speakStatus.textContent = "Finished reading the quoted card.";
  };
  speakStatus.textContent = "Reading only the quoted sheet lines.";
  window.speechSynthesis.speak(utterance);
}

function stopReading() {
  window.speechSynthesis?.cancel();
  speakStatus.hidden = false;
  speakStatus.textContent = "Reading stopped.";
}

async function openCamera(target) {
  cameraTarget = target;
  cameraTitle.textContent = target === "sheet" ? "Photograph the sheet" : "Photograph a bottle";
  cameraPanel.hidden = false;
  cameraStatus.textContent = "Starting the camera…";
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraStatus.textContent = "This browser has no camera access. Choose a photo instead.";
    return;
  }
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    cameraVideo.srcObject = cameraStream;
    await cameraVideo.play();
    cameraStatus.textContent = "Hold the page steady, then capture. Code still decides the card.";
  } catch {
    cameraStatus.textContent = "The camera could not be opened. Choose a photo instead.";
  }
}

async function captureCamera() {
  if (!cameraStream || !cameraVideo.videoWidth) {
    cameraStatus.textContent = "The camera is not ready yet.";
    return;
  }
  cameraCanvas.width = cameraVideo.videoWidth;
  cameraCanvas.height = cameraVideo.videoHeight;
  const context = cameraCanvas.getContext("2d");
  context.drawImage(cameraVideo, 0, 0);
  const blob = await new Promise((resolve) => cameraCanvas.toBlob(resolve, "image/jpeg", 0.92));
  closeCamera();
  if (!blob) return;
  if (cameraTarget === "sheet") await readSheetFile(blob);
  else await addBottlePhoto(blob);
}

function closeCamera() {
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  cameraVideo.srcObject = null;
  cameraPanel.hidden = true;
}

function namesClose(left, right) {
  const aliases = {
    lasix: "furosemide",
    frusemide: "furosemide",
    glucophage: "metformin",
    ventolin: "salbutamol",
    albuterol: "salbutamol",
    tylenol: "paracetamol",
    acetaminophen: "paracetamol",
    nitroglycerin: "glyceryltrinitrate",
    gtn: "glyceryltrinitrate",
  };
  const norm = (value) => String(value || "").toLowerCase().replace(/[^a-z]/g, "");
  const a = aliases[norm(left)] || norm(left);
  const b = aliases[norm(right)] || norm(right);
  return Boolean(a) && a === b;
}

function conflictBoardRow(item) {
  const barcode = item.product ? `${item.product.name} ${item.product.strength}` : "Barcode unread";
  const label = item.ocrText || "Printed label unread";
  const medicine = currentResult?.plan?.medicines?.find((entry) => namesClose(entry.name, item.product?.name));
  return {
    kind: "LABEL_CONFLICT",
    detail: item.detail,
    sheetLine: medicine?.source?.lineNumber ?? 0,
    sheetDose: medicine?.dose?.raw ?? "No dose chosen",
    sheetText: medicine?.source?.text ?? "The barcode and the printed label disagree.",
    medicineName: medicine?.name || item.product?.name || "Label conflict",
    bottleText: `Barcode ${barcode}. Label ${label}.`,
    bagText: `Barcode ${barcode}. Label ${label}.`,
  };
}

function spokenFromCard(items) {
  return items
    .map((item) => {
      const cite = item.citation ? ` Sheet line ${item.citation.lineNumber}.` : "";
      const body = String(item.body || "").replace(/\.+$/, "");
      return `${item.heading}. ${body}.${cite}`;
    })
    .join(" ");
}

function boardFromVerdicts(items) {
  return items
    .filter((item) => item.medicineName || item.kind === "MISSING_FROM_BAG")
    .map((item) => ({
      medicineName: item.medicineName || "Sheet medicine",
      sheetDose: item.sheetLine?.text || "See the sheet",
      sheetLine: item.sheetLine?.lineNumber || 0,
      sheetText: item.sheetLine?.text || "The sheet line is the source.",
      bagText: item.bottleText || null,
      kind: item.kind,
      detail: item.detail,
    }));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const demo = document.querySelector("#try-demo");
demo.addEventListener("click", async () => {
  const note = document.querySelector("#demo-status");
  demo.disabled = true;
  note.textContent = "Comparing the sample sheet with four labels…";
  try {
    await loadClaimBag("/fixtures/tuned/heart-night.txt",
      ["FUROSEMIDE 20 MG tablets", "LISINOPRIL 10 MG", "METFORMIN 500 MG", "IBUPROFEN 200 MG"].join("\n"));
    if (bagSummary.hidden) throw new Error("No result");
    note.textContent = "Fictional example loaded. Use sample data only.";
    reconcileBoard.tabIndex = -1;
    reconcileBoard.focus({ preventScroll: true });
    reconcileBoard.scrollIntoView({ block: "start" });
  } catch {
    note.textContent = "Demo unavailable. Retry in a minute or open Example discharge sheets.";
    demo.scrollIntoView({ block: "center" });
  } finally {
    demo.disabled = false;
  }
});
