const sheetText = document.querySelector("#sheet-text");
const bottleText = document.querySelector("#bottle-text");
const card = document.querySelector("#card");
const sheetStatus = document.querySelector("#sheet-status");
const verdicts = document.querySelector("#verdicts");
const evalGrid = document.querySelector("#eval-grid");
const evalFailures = document.querySelector("#eval-failures");

let currentSheet = "";

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((tab) => tab.classList.remove("active"));
    button.classList.add("active");
    document.querySelectorAll(".panel").forEach((panel) => panel.classList.add("hidden"));
    document.querySelector(`#${button.dataset.tab}`).classList.remove("hidden");
  });
});

document.querySelectorAll("[data-sample]").forEach((button) => {
  button.addEventListener("click", async () => {
    const response = await fetch(button.dataset.sample);
    sheetText.value = await response.text();
    await buildCard();
  });
});

document.querySelectorAll("[data-photo]").forEach((button) => {
  button.addEventListener("click", async () => {
    sheetStatus.textContent = "Reading the sample photo…";
    const response = await fetch(button.dataset.photo);
    const blob = await response.blob();
    sheetText.value = await readPhoto(blob);
    await buildCard();
  });
});

document.querySelector("#sheet-photo").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  sheetStatus.textContent = "Reading the sheet photo…";
  sheetText.value = await readPhoto(file);
  await buildCard();
});

document.querySelector("#bottle-photo").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const text = await readPhoto(file);
  bottleText.value = [bottleText.value.trim(), text.replace(/\s+/g, " ").trim()].filter(Boolean).join("\n");
});

document.querySelector("#build-card").addEventListener("click", buildCard);
document.querySelector("#print-card").addEventListener("click", () => window.print());

document.querySelector("#load-wrong-bag").addEventListener("click", () => {
  bottleText.value = [
    "FUROSEMIDE 20 MG tablets",
    "LISINOPRIL 10 MG",
    "METFORMIN 500 MG",
    "IBUPROFEN 200 MG",
  ].join("\n");
});

document.querySelector("#load-bag-photos").addEventListener("click", async () => {
  const photos = [
    "/fixtures/photos/furosemide-20.png",
    "/fixtures/photos/lisinopril-10.png",
    "/fixtures/photos/metformin-500.png",
    "/fixtures/photos/ibuprofen-200.png",
  ];
  const lines = [];
  for (const path of photos) {
    const blob = await (await fetch(path)).blob();
    lines.push((await readPhoto(blob)).replace(/\s+/g, " ").trim());
  }
  bottleText.value = lines.join("\n");
  await checkBag();
});

document.querySelector("#check-bag").addEventListener("click", checkBag);
document.querySelector("#run-eval").addEventListener("click", runEval);

async function readPhoto(file) {
  const imageBase64 = await blobToBase64(file);
  const response = await fetch("/api/ocr", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ imageBase64 }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The photo could not be read.");
  return data.text || "";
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
  currentSheet = sheetText.value;
  const response = await fetch("/api/sheet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: currentSheet }),
  });
  const data = await response.json();
  const status = data.result.status;
  sheetStatus.textContent =
    status === "READY"
      ? "Night card built from the sheet."
      : status === "CHECK"
        ? "Night card built. One or more lines need a person to check them."
        : data.result.reason;
  sheetStatus.className = `status ${status}`;
  card.innerHTML = data.card
    .map((item) => {
      const cite = item.citation
        ? `<span class="cite">Sheet line ${item.citation.lineNumber}: ${escapeHtml(item.citation.text)}</span>`
        : "";
      return `<li><strong>${escapeHtml(item.heading)}</strong><div>${escapeHtml(item.body)}</div>${cite}</li>`;
    })
    .join("");
}

async function checkBag() {
  const bottles = bottleText.value.split("\n").map((line) => line.trim()).filter(Boolean);
  const response = await fetch("/api/bag", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sheet: currentSheet || sheetText.value, bottles }),
  });
  const data = await response.json();
  if (!response.ok) {
    verdicts.innerHTML = `<li class="UNREADABLE">${escapeHtml(data.error)}</li>`;
    return;
  }
  verdicts.innerHTML = data.verdicts
    .map((item) => {
      const cite = item.sheetLine
        ? `<span class="cite">Sheet line ${item.sheetLine.lineNumber}: ${escapeHtml(item.sheetLine.text)}</span>`
        : "";
      return `<li class="${item.kind}"><strong>${escapeHtml(item.kind.replaceAll("_", " "))}</strong><div>${escapeHtml(item.detail)}</div>${cite}</li>`;
    })
    .join("");
}

async function runEval() {
  const response = await fetch("/api/eval");
  const report = await response.json();
  const rows = [
    ["Sheets scored", `${report.statusCorrect} of ${report.sheets}`],
    ["Held-out sheets scored", `${report.heldOutStatusCorrect} of ${report.heldOutSheets}`],
    ["Medicines exact", `${report.medicineExact} of ${report.medicineExpected}`],
    ["Invented medicines", String(report.inventedMedicines)],
    ["Invented doses", String(report.inventedDoses)],
    ["Call-if counts exact", `${report.callIfExact} of ${report.sheets}`],
    ["Missed-dose presence exact", `${report.missedDoseExact} of ${report.sheets}`],
    ["Cards quote the sheet", `${report.cardsQuoteSheet} of ${report.sheets}`],
    ["Bag verdicts", `${report.bagVerdictsCorrect} of ${report.bagVerdicts}`],
  ];
  evalGrid.innerHTML = rows.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join("");
  evalFailures.innerHTML = report.failures.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
