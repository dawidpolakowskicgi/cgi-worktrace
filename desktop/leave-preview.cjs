(function () {
  const validDate = globalThis.TavriEntries.isDateLiteral;
  const labels = { approved: "Approved", pending: "Pending approval", planned: "Planned" };
  const key = "tavri-leave-preview";
  const panel = document.createElement("details");
  panel.className = "settings-card leave-preview";
  const heading = document.createElement("summary");
  heading.textContent = "My Time · Leave calendar";
  const list = document.createElement("ul");
  panel.append(heading, list);
  document.getElementById("focusSection").after(panel);
  function render(rows) {
    list.replaceChildren(...rows.map(row => {
      const item = document.createElement("li");
      item.textContent = row.start + " – " + row.end + " · " + TavriI18n.translate(labels[row.status]) + " · " + row.days + " d";
      return item;
    }));
    panel.hidden = !rows.length;
  }
  try { render(JSON.parse(localStorage.getItem(key) || "[]")); } catch { render([]); }
  const feedback = document.getElementById("leaveFeedback");
  const auto = document.getElementById("leaveAuto");
  const modeKey = "tavri-leave-auto";
  auto.checked = localStorage.getItem(modeKey) !== "off";
  let generation = 0;
  let reading = false;
  let previous;
  function parse(content) {
    const data = JSON.parse(content);
    if (data.schemaVersion !== 1 || !Array.isArray(data.entries)) throw Error();
    const rows = [];
    for (const entry of data.entries) {
      if (!entry || !validDate(entry.start) || !validDate(entry.end) || entry.end < entry.start ||
          !["approved","pending","planned","voided"].includes(entry.status) ||
          !["vacation","sick","other"].includes(entry.type) || !Number.isFinite(entry.days) || entry.days < 0) throw Error();
      if (entry.type === "vacation" && entry.status !== "voided") {
        const { start, end, status, days } = entry;
        rows.push({ start, end, status, days });
      }
    }
    rows.sort((a,b) => b.start.localeCompare(a.start));
    return rows;
  }
  function apply(content) {
    const rows = parse(content);
    localStorage.setItem(key, JSON.stringify(rows));
    render(rows);
  }
  function setMode(enabled) {
    generation++;
    previous = undefined;
    auto.checked = enabled;
    localStorage.setItem(modeKey, enabled ? "on" : "off");
    feedback.textContent = "";
  }
  async function refresh() {
    if (!auto.checked || reading) return;
    const request = generation;
    reading = true;
    try {
      const content = await window.tavri.getLeavePreview();
      if (request !== generation) return;
      if (content === null) {
        previous = undefined;
        feedback.textContent = TavriI18n.translate("Open My Time to start syncing.");
      } else {
        if (content !== previous) apply(content);
        previous = content;
        feedback.textContent = TavriI18n.translate("Synced with My Time");
      }
    } catch {
      if (request === generation) feedback.textContent = TavriI18n.translate("Could not refresh leave preview.");
    } finally {
      reading = false;
    }
  }
  auto.onchange = () => { setMode(auto.checked); refresh(); };
  document.getElementById("leaveImport").onchange = async ({ target }) => {
    const file = target.files[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw Error();
      apply(await file.text());
      setMode(false);
      feedback.textContent = TavriI18n.translate("Leave calendar") + " · " + list.children.length;
    } catch { feedback.textContent = "Invalid My Time file or unavailable storage."; }
    target.value = "";
  };
  document.getElementById("leaveClear").onclick = () => {
    setMode(false);
    localStorage.removeItem(key);
    render([]);
    feedback.textContent = "Preview cleared.";
  };
  refresh();
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  window.setInterval(() => { if (!document.hidden) refresh(); }, 10_000);
})();
