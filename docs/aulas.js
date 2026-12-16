"use strict";

const lessonSection = document.querySelector("#matriz");
const results = lessonSection.querySelector("#results");
const search = lessonSection.querySelector("#search");
const axisFilter = lessonSection.querySelector("#axis-filter");
const certificationFilter = lessonSection.querySelector("#cert-filter");
const progressBar = lessonSection.querySelector("#progresso-aulas");
const progressText = lessonSection.querySelector("#progresso-texto");
const progressNote = lessonSection.querySelector("#progresso-nota");
const storageKey = "sola-scriptura.aulas-assistidas.v1";
const axisPanels = [...lessonSection.querySelectorAll(".axis-detail")];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function normalize(text) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
}

function durationLabel(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  return [hours && hours + " h", minutes && minutes + " min", remainder && remainder + " s"].filter(Boolean).join(" ");
}

function isWatchable(lesson) {
  return /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}(?:&t=\d+s?)?$/.test(lesson.videoUrl);
}

function isValidated(lesson) {
  return lesson.validationStatus === "validado";
}

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function startCourse({ lessons }) {
  const available = lessons.filter(isWatchable);
  const validatedCount = available.filter(isValidated).length;
  const watched = readProgress();
  const quickLinks = lessonSection.querySelector(".axis-links");
  const rendered = new Map();

  function updateProgress() {
    const count = available.filter(lesson => watched.has(lesson.id)).length;
    progressBar.value = count;
    progressText.textContent = "Seu progresso · " + count + " de " + lessons.length + " assistidas";
  }

  function makeLesson(lesson) {
    const item = element("li", "", "course-lesson");
    item.id = "aula-" + lesson.id.toLowerCase().replaceAll(" ", "-");
    const label = "Aula " + String(lesson.number).padStart(3, "0");
    const heading = element("h4", label + " · " + lesson.title);
    item.append(element("p", lesson.id, "course-help"), heading);
    const pending = !isValidated(lesson);
    const statusId = item.id + "-curadoria";
    if (pending) {
      const status = element("p", "Em curadoria", "course-pending");
      status.id = statusId;
      item.append(status);
    }
    if (isWatchable(lesson)) {
      const meta = [...new Set([lesson.speaker, lesson.channel].filter(Boolean))];
      if (lesson.durationSeconds) meta.push(durationLabel(lesson.durationSeconds));
      item.append(element("p", lesson.videoTitle));
      if (meta.length) item.append(element("p", meta.join(" · "), "course-help"));
      const actions = element("div", "", "course-actions");
      const watch = element("a", "Assistir à aula", "course-watch");
      watch.href = lesson.videoUrl;
      watch.target = "_blank";
      watch.rel = "noopener noreferrer";
      watch.setAttribute("aria-label", "Assistir à aula " + lesson.number + " — " + lesson.title + " (nova aba)");
      if (pending) watch.setAttribute("aria-describedby", statusId);
      const marked = element("label", "", "course-watched");
      const checkbox = element("input");
      checkbox.type = "checkbox";
      checkbox.checked = watched.has(lesson.id);
      checkbox.setAttribute("aria-label", "Marcar aula " + lesson.number + " como assistida");
      checkbox.addEventListener("change", () => {
        const updated = readProgress();
        watched.forEach(id => updated.add(id));
        if (checkbox.checked) updated.add(lesson.id);
        else updated.delete(lesson.id);
        watched.clear();
        updated.forEach(id => watched.add(id));
        try {
          localStorage.setItem(storageKey, JSON.stringify([...watched]));
        } catch {
          progressNote.textContent = "O navegador bloqueou o armazenamento. As marcações duram até fechar esta página.";
        }
        updateProgress();
      });
      marked.append(checkbox, document.createTextNode("Assisti à aula"));
      actions.append(watch, marked);
      item.append(actions);
    }

    const searchable = normalize([
      label, lesson.id, lesson.title, lesson.component,
      ...(lesson.topics || []), isWatchable(lesson) ? lesson.videoTitle : "",
      isWatchable(lesson) ? lesson.speaker : "", isWatchable(lesson) ? lesson.channel : ""
    ].join(" "));
    rendered.set(lesson.id, { item, lesson, searchable });
    return item;
  }

  const axes = axisPanels.map(panel => {
    const axisLessons = lessons.filter(lesson => String(lesson.axis) === panel.dataset.axis);
    const container = panel.querySelector(".course-components");
    const groups = new Map();
    for (const lesson of axisLessons) {
      if (!groups.has(lesson.component)) {
        const group = element("details", "", "course-component");
        const summary = element("summary");
        const label = element("strong", lesson.component);
        const count = element("span", "", "course-help");
        const items = element("ol", "", "course-lessons");
        summary.append(label, count);
        group.append(summary, items);
        container.append(group);
        groups.set(lesson.component, { group, items, count });
      }
      groups.get(lesson.component).items.append(makeLesson(lesson));
    }
    const name = panel.querySelector("summary strong").textContent;
    const axisValidatedCount = axisLessons.filter(isValidated).length;
    const countLabel = axisValidatedCount + " de " + axisLessons.length + " validadas";
    panel.querySelector(".count").textContent = countLabel;
    const shortcut = element("a", name);
    shortcut.href = "#" + panel.id;
    shortcut.append(element("span", " · " + countLabel, "course-help"));
    shortcut.addEventListener("click", () => {
      if (panel.hidden) resetFilters();
      panel.open = true;
    });
    quickLinks.append(shortcut);
    return { panel, groups, axisLessons, shortcut };
  });

  function filter({ autoOpen = true } = {}) {
    const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    const axis = axisFilter.value;
    const certification = certificationFilter.value;
    const active = Boolean(terms.length || axis || certification);
    let visible = 0;
    let visibleAxes = 0;
    for (const entry of axes) {
      const { panel, groups, axisLessons, shortcut } = entry;
      const matches = new Map();
      for (const lesson of axisLessons) {
        const record = rendered.get(lesson.id);
        const show = (!axis || panel.dataset.axis === axis) &&
          (!certification || String(lesson.certified) === certification) &&
          terms.every(term => record.searchable.includes(term));
        record.item.hidden = !show;
        if (show) matches.set(lesson.component, (matches.get(lesson.component) || 0) + 1);
      }
      let axisMatches = 0;
      for (const [component, { group, count, items }] of groups) {
        const groupMatches = matches.get(component) || 0;
        group.hidden = !groupMatches;
        if (autoOpen && terms.length) group.open = Boolean(groupMatches);
        count.textContent = " · " + groupMatches + (groupMatches === 1 ? " aula" : " aulas");
        if (groupMatches && groupMatches !== items.children.length) {
          count.textContent += " / " + items.children.length;
        }
        axisMatches += groupMatches;
      }
      panel.hidden = !axisMatches;
      if (active && autoOpen) panel.open = Boolean(axisMatches);
      if (axis && panel.dataset.axis === axis) shortcut.setAttribute("aria-current", "true");
      else shortcut.removeAttribute("aria-current");
      if (axisMatches) visibleAxes++;
      visible += axisMatches;
    }
    results.textContent = visible
      ? visible + (visible === 1 ? " aula encontrada" : " aulas encontradas") + " · " + visibleAxes + (visibleAxes === 1 ? " eixo" : " eixos")
      : "Nenhuma aula encontrada. Experimente outro termo ou limpe os filtros.";
  }

  function resetFilters() {
    search.value = "";
    axisFilter.value = "";
    certificationFilter.value = "";
    for (const { panel, groups } of axes) {
      panel.open = false;
      for (const { group } of groups.values()) group.open = false;
    }
    filter();
  }

  function openAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches(".axis-detail, .course-lesson")) {
      if (target.hidden || target.closest("[hidden]")) resetFilters();
      for (let wrapper = target; wrapper && wrapper !== lessonSection; wrapper = wrapper.parentElement) {
        if (wrapper.tagName === "DETAILS") wrapper.open = true;
      }
      target.scrollIntoView();
    }
  }

  search.addEventListener("input", () => filter());
  axisFilter.addEventListener("change", () => filter());
  certificationFilter.addEventListener("change", () => filter());
  lessonSection.querySelector("#reset").addEventListener("click", resetFilters);
  lessonSection.querySelector("#expand").addEventListener("click", () => {
    for (const { panel } of axes) if (!panel.hidden) panel.open = true;
  });
  lessonSection.querySelector("#collapse").addEventListener("click", () => {
    for (const { panel, groups } of axes) {
      panel.open = false;
      for (const { group } of groups.values()) group.open = false;
    }
  });

  lessonSection.querySelector("#csv").addEventListener("click", () => {
    const rows = [["Eixo", "Componente", "Aula", "Código", "Título", "Certificação", "Vídeo", "Curadoria"]];
    for (const { item, lesson } of rendered.values()) {
      if (item.hidden) continue;
      const axis = axisPanels[lesson.axis].querySelector("summary strong").textContent;
      rows.push([axis, lesson.component, lesson.number, lesson.id, lesson.title,
        lesson.certified === null ? "—" : lesson.certified ? "Certificada" : "Sem certificação",
        isWatchable(lesson) ? lesson.videoUrl : "",
        isValidated(lesson) ? "Validado" : "Em curadoria"]);
    }
    const csv = "\ufeff" + rows.map(row => row.map(cell => '"' + String(cell).replaceAll('"', '""') + '"').join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = element("a");
    link.href = url;
    link.download = "matriz-pastoral.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  document.querySelector("#print")?.addEventListener("click", () => {
    const panels = [...lessonSection.querySelectorAll(".axis-detail, .course-component")];
    const previous = panels.map(panel => panel.open);
    panels.forEach(panel => { if (!panel.hidden) panel.open = true; });
    window.print();
    panels.forEach((panel, index) => { panel.open = previous[index]; });
  });

  window.addEventListener("storage", event => {
    if (event.key !== storageKey && event.key !== null) return;
    watched.clear();
    readProgress().forEach(id => watched.add(id));
    for (const { item, lesson } of rendered.values()) {
      const checkbox = item.querySelector("input");
      if (checkbox) checkbox.checked = watched.has(lesson.id);
    }
    updateProgress();
  });
  const axis = new URLSearchParams(location.search).get("eixo");
  if (axisPanels.some(panel => panel.dataset.axis === axis)) axisFilter.value = axis;
  lessonSection.querySelector("#aulas-disponiveis").textContent = available.length;
  lessonSection.querySelector("#aulas-validadas").textContent = validatedCount;
  lessonSection.querySelector("#aulas-em-curadoria").textContent = lessons.length - validatedCount;
  lessonSection.querySelector("#controles-aulas").hidden = false;
  lessonSection.querySelector("#acoes-aulas").hidden = false;
  progressBar.max = lessons.length;
  updateProgress();
  filter();
  openAnchor();
  window.addEventListener("hashchange", openAnchor);
}

fetch("aulas.json")
  .then(response => {
    if (!response.ok) throw new Error("Catálogo indisponível");
    return response.json();
  })
  .then(startCourse)
  .catch(() => {
    results.textContent = "O catálogo não pôde ser carregado. Recarregue a página ou consulte a matriz no documento integral.";
    const fallback = element("a", " Abrir o documento integral");
    fallback.href = "documento-integral.html#matriz";
    results.append(fallback);
  });
