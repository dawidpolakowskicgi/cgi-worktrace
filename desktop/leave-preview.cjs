(function () {
  const validDate = globalThis.TavriEntries.isDateLiteral;
  const labels = { approved: "Approved", pending: "Pending approval", planned: "Planned" };
  const key = "tavri-leave-preview";
  const panel = document.createElement("details");
  panel.className = "settings-card leave-preview";
  const heading = document.createElement("summary");
  heading.textContent = "Leave calendar";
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
  document.getElementById("leaveImport").onchange = async ({ target }) => {
    const file = target.files[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw Error();
      const data = JSON.parse(await file.text());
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
      localStorage.setItem(key, JSON.stringify(rows));
      render(rows);
      feedback.textContent = TavriI18n.translate("Leave calendar") + " · " + rows.length;
    } catch { feedback.textContent = "Invalid My Time file or unavailable storage."; }
    target.value = "";
  };
  document.getElementById("leaveClear").onclick = () => {
    localStorage.removeItem(key); render([]); feedback.textContent = "Preview cleared.";
  };
})();
