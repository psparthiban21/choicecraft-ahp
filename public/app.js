const state = {
  summaries: [],
  evaluation: null,
  config: { aiEnabled: false, modelProfiles: [] },
  tab: "overview",
  saving: false,
};

const app = document.querySelector("#app");
const toastElement = document.querySelector("#toast");
let saveTimer;

const tabs = [
  ["overview", "Overview"],
  ["vendors", "Vendors & gates"],
  ["judgments", "Pairwise judgments"],
  ["scoring", "Vendor scoring"],
  ["results", "Results"],
  ["research", "AI research"],
];

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeUrl(value = "") {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? escapeHtml(url.href) : "#";
  } catch {
    return "#";
  }
}

function toast(message) {
  toastElement.textContent = message;
  toastElement.classList.add("show");
  setTimeout(() => toastElement.classList.remove("show"), 2500);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}

async function load() {
  try {
    [state.summaries, state.config] = await Promise.all([
      api("/api/evaluations"),
      api("/api/config"),
    ]);
    if (state.summaries.length) await selectEvaluation(state.summaries[0].id);
    else render();
  } catch (error) {
    app.innerHTML = `<main class="loading-shell"><h2>Unable to load VendorLens</h2><p>${escapeHtml(error.message)}</p></main>`;
  }
}

async function selectEvaluation(id) {
  state.evaluation = await api(`/api/evaluations/${id}`);
  render();
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveEvaluation, 500);
}

async function saveEvaluation() {
  if (!state.evaluation || state.saving) return;
  state.saving = true;
  try {
    state.evaluation = await api(`/api/evaluations/${state.evaluation.id}`, {
      method: "PUT",
      body: JSON.stringify(state.evaluation),
    });
    const summary = state.summaries.find((item) => item.id === state.evaluation.id);
    if (summary) {
      summary.name = state.evaluation.name;
      summary.status = state.evaluation.status;
      summary.vendorCount = state.evaluation.vendors.length;
    }
  } catch (error) {
    toast(error.message);
  } finally {
    state.saving = false;
  }
}

function pageHeading(kicker, title, description, action = "") {
  return `<div class="page-heading"><div><p class="eyebrow">${kicker}</p><h2>${title}</h2><p class="lede">${description}</p></div>${action}</div>`;
}

function renderShell(content) {
  const current = state.evaluation;
  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><div class="brand-mark">VL</div><div><strong>VendorLens</strong><span>AHP PROCUREMENT STUDIO</span></div></div>
        <p class="sidebar-label">Evaluations</p>
        <div>${state.summaries
          .map(
            (item) =>
              `<button class="evaluation-link ${item.id === current?.id ? "active" : ""}" data-evaluation-id="${item.id}"><strong>${escapeHtml(item.name)}</strong><small>${item.vendorCount} vendors · ${escapeHtml(item.status)}</small></button>`,
          )
          .join("")}</div>
        <button class="new-evaluation" id="new-evaluation">＋ New evaluation</button>
        ${current ? `<p class="sidebar-label">Workspace</p><nav>${tabs.map(([id, label]) => `<button class="nav-link ${state.tab === id ? "active" : ""}" data-tab="${id}">${label}</button>`).join("")}</nav>` : ""}
      </aside>
      <section class="workspace">
        <header class="topbar"><h1>${current ? escapeHtml(current.name) : "Decision workspace"}</h1>${current ? `<span class="status-pill">${escapeHtml(current.status)}</span>` : ""}</header>
        <main class="content">${content}</main>
      </section>
    </div>`;
  bindShell();
}

function render() {
  if (!state.evaluation) {
    renderShell(
      `${pageHeading("Start here", "A defensible cloud decision", "Create an evaluation to begin.")}<div class="empty"><button class="btn primary" id="empty-create">Create evaluation</button></div>`,
    );
    document.querySelector("#empty-create")?.addEventListener("click", createEvaluation);
    return;
  }
  const pages = { overview, vendors, judgments, scoring, results, research };
  renderShell(pages[state.tab]());
  bindPage();
}

function overview() {
  const evaluation = state.evaluation;
  const qualified = evaluation.vendors.filter((vendor) =>
    evaluation.gates.every((gate) => !gate.required || vendor.gateResults?.[gate.id]),
  ).length;
  return `${pageHeading("Decision brief", "Build the case before the ranking", "Capture the objective and monitor whether the evaluation is ready for an approval-quality result.")}
    <div class="grid three">
      <article class="card metric"><span class="tag">Vendors</span><div class="metric-value">${evaluation.vendors.length}</div><p>${qualified} currently pass all mandatory gates</p></article>
      <article class="card metric"><span class="tag">Criteria</span><div class="metric-value">${evaluation.criteria.length}</div><p>${(evaluation.criteria.length * (evaluation.criteria.length - 1)) / 2} pairwise judgments required</p></article>
      <article class="card metric"><span class="tag">Evidence</span><div class="metric-value">${evaluation.research.length}</div><p>AI research briefs awaiting or completing review</p></article>
    </div>
    <div class="section-title"><h3>Evaluation charter</h3></div>
    <article class="card">
      <label>Evaluation name<input id="evaluation-name" value="${escapeHtml(evaluation.name)}" maxlength="160" /></label>
      <label>Decision objective<textarea id="evaluation-objective" maxlength="2000">${escapeHtml(evaluation.objective)}</textarea></label>
      <p>Changes are saved automatically. Scoring remains deterministic and separate from AI research.</p>
    </article>`;
}

function vendors() {
  const evaluation = state.evaluation;
  return `${pageHeading("Qualification", "Vendor facts before preferences", "Add candidate vendors and enforce mandatory requirements before their weighted scores are considered.", '<button class="btn primary" id="add-vendor">＋ Add vendor</button>')}
    <div id="add-vendor-form"></div>
    <div class="grid two">${evaluation.vendors.length ? evaluation.vendors.map(vendorCard).join("") : '<div class="empty">No vendors yet.</div>'}</div>`;
}

function vendorCard(vendor) {
  const evaluation = state.evaluation;
  const qualified = evaluation.gates.every(
    (gate) => !gate.required || vendor.gateResults?.[gate.id],
  );
  return `<article class="card vendor-card" data-vendor="${vendor.id}">
    <header><div><h3>${escapeHtml(vendor.name)}</h3>${vendor.website ? `<a href="${safeUrl(vendor.website)}" target="_blank" rel="noreferrer">${escapeHtml(vendor.website)}</a>` : ""}</div><span class="tag">${qualified ? "Qualified" : "Gate review"}</span></header>
    <p>${escapeHtml(vendor.details || "No manager notes supplied.")}</p>
    <div class="check-list">${evaluation.gates
      .map(
        (gate) =>
          `<label class="check-item"><input type="checkbox" data-gate="${gate.id}" ${vendor.gateResults?.[gate.id] ? "checked" : ""} /> ${escapeHtml(gate.name)} ${gate.required ? "(required)" : ""}</label>`,
      )
      .join("")}</div>
  </article>`;
}

const scaleOptions = [
  [1 / 9, "Right is extremely more important"],
  [1 / 7, "Right is very strongly more important"],
  [1 / 5, "Right is strongly more important"],
  [1 / 3, "Right is moderately more important"],
  [1, "Equal importance"],
  [3, "Left is moderately more important"],
  [5, "Left is strongly more important"],
  [7, "Left is very strongly more important"],
  [9, "Left is extremely more important"],
];

function judgments() {
  const evaluation = state.evaluation;
  const rows = [];
  for (let left = 0; left < evaluation.criteria.length; left += 1) {
    for (let right = left + 1; right < evaluation.criteria.length; right += 1) {
      const leftCriterion = evaluation.criteria[left];
      const rightCriterion = evaluation.criteria[right];
      const key = `${leftCriterion.id}:${rightCriterion.id}`;
      const selected = Number(evaluation.comparisons[key] ?? 1);
      rows.push(
        `<div class="comparison-row"><strong>${escapeHtml(leftCriterion.name)}</strong><select data-comparison="${key}" aria-label="Compare ${escapeHtml(leftCriterion.name)} with ${escapeHtml(rightCriterion.name)}">${scaleOptions.map(([value, label]) => `<option value="${value}" ${Math.abs(value - selected) < 0.0001 ? "selected" : ""}>${label}</option>`).join("")}</select><strong>${escapeHtml(rightCriterion.name)}</strong></div>`,
      );
    }
  }
  return `${pageHeading("AHP judgments", "Compare what matters", "Use Saaty’s reciprocal scale. The consistency check will identify whether the judgments form a coherent set.")}
    <div class="notice">Complete each comparison independently. A consistency ratio at or below 10% is the acceptance gate used by this tool.</div>
    <article class="card">${rows.join("")}</article>
    <div class="button-row"><button class="btn primary" id="check-consistency">Calculate and check consistency</button></div>`;
}

function scoring() {
  const evaluation = state.evaluation;
  return `${pageHeading("Evidence scoring", "Score only what you can support", "Assign a 0–100 score against a documented rubric. AI can collect evidence, but the manager owns every score.")}
    ${evaluation.vendors.length ? evaluation.vendors.map(scoreCard).join("") : '<div class="empty">Add vendors before scoring.</div>'}`;
}

function scoreCard(vendor) {
  return `<article class="card score-vendor" data-vendor="${vendor.id}"><h3>${escapeHtml(vendor.name)}</h3>${state.evaluation.criteria
    .map((criterion) => {
      const score = Number(vendor.scores?.[criterion.id] ?? 0);
      return `<div class="score-row"><div><strong>${escapeHtml(criterion.name)}</strong><small>${escapeHtml(criterion.description || "")}</small></div><input type="range" min="0" max="100" value="${score}" data-score-range="${criterion.id}" aria-label="${escapeHtml(criterion.name)} score" /><input type="number" min="0" max="100" value="${score}" data-score-number="${criterion.id}" /></div>`;
    })
    .join("")}</article>`;
}

function results() {
  const result = state.evaluation.result;
  if (!result) {
    return `${pageHeading("Decision output", "Turn judgments into a ranking", "Run the deterministic calculation when qualification, comparisons and scoring are ready.")}<div class="empty"><p>No calculation has been run yet.</p><button class="btn primary" id="calculate">Calculate ranking</button></div>`;
  }
  const leader = result.results.find((item) => item.qualified);
  return `${pageHeading("Decision output", "A ranking you can explain", "Review weights, consistency, qualification status and sensitivity before making a recommendation.", '<button class="btn primary" id="calculate">Recalculate</button>')}
    <div class="notice ${result.isConsistent ? "success" : ""}">${result.isConsistent ? "Quality gate passed" : "Review required"}: consistency ratio ${(result.consistencyRatio * 100).toFixed(2)}% ${result.isConsistent ? "is within" : "exceeds"} the 10% threshold.</div>
    <div class="section-title"><h3>Vendor ranking</h3>${leader ? `<span class="tag">Leader · ${escapeHtml(leader.vendorName)}</span>` : ""}</div>
    <article class="card">${result.results
      .map(
        (item) =>
          `<div class="result-row"><span class="result-rank">${item.rank ?? "—"}</span><strong>${escapeHtml(item.vendorName)}</strong><div>${item.qualified ? `<progress class="score-progress" max="100" value="${item.score}">${item.score.toFixed(1)}</progress>` : `<span class="tag">Failed: ${escapeHtml(item.failedGates.join(", "))}</span>`}</div><strong>${item.qualified ? item.score.toFixed(1) : "DQ"}</strong></div>`,
      )
      .join("")}</article>
    <div class="grid two">
      <article class="card"><h3>Criteria weights</h3>${result.criteria.map((item) => `<div class="result-row"><span></span><span>${escapeHtml(item.name)}</span><progress class="score-progress" max="100" value="${item.weight * 100}">${(item.weight * 100).toFixed(1)}</progress><strong>${(item.weight * 100).toFixed(1)}%</strong></div>`).join("")}</article>
      <article class="card"><h3>Sensitivity: +20% criterion weight</h3>${result.sensitivity.map((item) => `<p><strong>${escapeHtml(item.criterionName)}:</strong> ${escapeHtml(item.leader || "No qualified vendor")} leads</p>`).join("")}</article>
    </div>`;
}

function research() {
  const evaluation = state.evaluation;
  const options = evaluation.vendors
    .map((vendor) => `<option value="${vendor.id}">${escapeHtml(vendor.name)}</option>`)
    .join("");
  const profiles = state.config.modelProfiles
    .map(
      (profile) =>
        `<option value="${profile.id}">${escapeHtml(profile.label)} · ${escapeHtml(profile.model)}</option>`,
    )
    .join("");
  return `${pageHeading("Evidence assistant", "Research with traceable sources", "OpenAI web search prepares a procurement brief. Every result is pending review and never changes a score automatically.")}
    <article class="card">
      ${state.config.aiEnabled ? `<div class="form-row"><label>Vendor<select id="research-vendor">${options}</select></label><label>Model profile<select id="research-profile">${profiles}</select></label></div><div class="button-row"><button class="btn primary" id="run-research" ${evaluation.vendors.length ? "" : "disabled"}>Run vendor research</button></div>` : '<div class="notice">OpenAI research is disabled. Add OPENAI_API_KEY to the server secret or .env file; deterministic AHP evaluation remains fully available.</div>'}
    </article>
    <div class="section-title"><h3>Research briefs</h3><span class="tag">Human review required</span></div>
    ${evaluation.research.length ? evaluation.research.map(researchCard).join("") : '<div class="empty">No AI research has been run.</div>'}`;
}

function researchCard(item) {
  return `<article class="card research-card"><header><div><h3>${escapeHtml(item.vendorName)}</h3><p>${escapeHtml(item.model)} · ${new Date(item.createdAt).toLocaleString()}</p></div><span class="tag">${escapeHtml(item.status)}</span></header><div class="research-output">${escapeHtml(item.summary)}</div>${item.sources?.length ? `<h4>Sources</h4><ol class="source-list">${item.sources.map((source) => `<li><a href="${safeUrl(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(source.title)}</a></li>`).join("")}</ol>` : ""}</article>`;
}

function bindShell() {
  document
    .querySelectorAll("[data-evaluation-id]")
    .forEach((button) =>
      button.addEventListener("click", () => selectEvaluation(button.dataset.evaluationId)),
    );
  document.querySelectorAll("[data-tab]").forEach((button) =>
    button.addEventListener("click", () => {
      state.tab = button.dataset.tab;
      render();
    }),
  );
  document.querySelector("#new-evaluation")?.addEventListener("click", createEvaluation);
}

function bindPage() {
  document.querySelector("#evaluation-name")?.addEventListener("input", (event) => {
    state.evaluation.name = event.target.value;
    scheduleSave();
  });
  document.querySelector("#evaluation-objective")?.addEventListener("input", (event) => {
    state.evaluation.objective = event.target.value;
    scheduleSave();
  });
  document.querySelector("#add-vendor")?.addEventListener("click", showVendorForm);
  document.querySelectorAll("[data-gate]").forEach((checkbox) =>
    checkbox.addEventListener("change", () => {
      const vendor = state.evaluation.vendors.find(
        (item) => item.id === checkbox.closest("[data-vendor]").dataset.vendor,
      );
      vendor.gateResults[checkbox.dataset.gate] = checkbox.checked;
      state.evaluation.result = null;
      scheduleSave();
      render();
    }),
  );
  document.querySelectorAll("[data-comparison]").forEach((select) =>
    select.addEventListener("change", () => {
      state.evaluation.comparisons[select.dataset.comparison] = Number(select.value);
      state.evaluation.result = null;
      scheduleSave();
    }),
  );
  document.querySelector("#check-consistency")?.addEventListener("click", calculate);
  document.querySelector("#calculate")?.addEventListener("click", calculate);
  document.querySelectorAll("[data-score-range]").forEach((range) => {
    range.addEventListener("input", () => updateScore(range, "range"));
  });
  document.querySelectorAll("[data-score-number]").forEach((number) => {
    number.addEventListener("change", () => updateScore(number, "number"));
  });
  document.querySelector("#run-research")?.addEventListener("click", runResearch);
}

async function createEvaluation() {
  const name = window.prompt("Evaluation name", "Cloud vendor evaluation");
  if (!name) return;
  try {
    const evaluation = await api("/api/evaluations", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    state.summaries.unshift({
      id: evaluation.id,
      name: evaluation.name,
      objective: evaluation.objective,
      status: evaluation.status,
      vendorCount: 0,
      updatedAt: evaluation.updatedAt,
    });
    state.evaluation = evaluation;
    state.tab = "overview";
    render();
  } catch (error) {
    toast(error.message);
  }
}

function showVendorForm() {
  const container = document.querySelector("#add-vendor-form");
  container.innerHTML = `<form class="card" id="vendor-form"><div class="form-row"><label>Vendor name<input name="name" required maxlength="160" /></label><label>Website<input name="website" type="url" maxlength="500" placeholder="https://" /></label></div><label>Manager notes<textarea name="details" maxlength="5000"></textarea></label><div class="button-row"><button class="btn primary" type="submit">Save vendor</button></div></form>`;
  container.querySelector("form").addEventListener("submit", addVendor);
}

async function addVendor(event) {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.target));
  try {
    const vendor = await api(`/api/evaluations/${state.evaluation.id}/vendors`, {
      method: "POST",
      body: JSON.stringify(values),
    });
    state.evaluation.vendors.push(vendor);
    render();
    toast("Vendor added.");
  } catch (error) {
    toast(error.message);
  }
}

function updateScore(element, source) {
  const card = element.closest("[data-vendor]");
  const vendor = state.evaluation.vendors.find((item) => item.id === card.dataset.vendor);
  const criterion = element.dataset.scoreRange || element.dataset.scoreNumber;
  const value = Math.max(0, Math.min(100, Number(element.value) || 0));
  vendor.scores[criterion] = value;
  state.evaluation.result = null;
  const counterpart = card.querySelector(
    source === "range" ? `[data-score-number="${criterion}"]` : `[data-score-range="${criterion}"]`,
  );
  counterpart.value = value;
  scheduleSave();
}

async function calculate() {
  await saveEvaluation();
  try {
    state.evaluation.result = await api(`/api/evaluations/${state.evaluation.id}/calculate`, {
      method: "POST",
    });
    state.evaluation.status = state.evaluation.result.isConsistent
      ? "evaluated"
      : "review-required";
    state.tab = "results";
    render();
  } catch (error) {
    toast(error.message);
  }
}

async function runResearch() {
  const button = document.querySelector("#run-research");
  button.disabled = true;
  button.textContent = "Researching…";
  try {
    const report = await api(`/api/evaluations/${state.evaluation.id}/research`, {
      method: "POST",
      body: JSON.stringify({
        vendorId: document.querySelector("#research-vendor").value,
        profileId: document.querySelector("#research-profile").value,
      }),
    });
    state.evaluation.research.unshift(report);
    render();
    toast("Research brief created for review.");
  } catch (error) {
    toast(error.message);
    button.disabled = false;
    button.textContent = "Run vendor research";
  }
}

load();
