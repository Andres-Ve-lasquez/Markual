const DEFAULT_AXES = ["Lectura", "Numeros", "Geometria", "Datos"];
const LETTERS = ["A", "B", "C", "D", "E"];
const OMR_PAGE = { width: 1200, height: 1700, marker: 44, margin: 86 };
const STORAGE_KEY = "markual.project.v1";
const state = {
  questionCount: 20,
  optionCount: 4,
  pointsPerQuestion: 1,
  axes: [...DEFAULT_AXES],
  key: [],
  submissions: [],
  courseStudents: [],
  activeSubmissionId: null,
  selectedStudentKey: null,
  lastResult: null,
  axisChart: null,
  batchProcessing: false,
  activeTab: "setup",
  saveTimer: null,
  isRestoring: false
};

const els = {
  courseName: document.querySelector("#courseName"),
  testName: document.querySelector("#testName"),
  questionCount: document.querySelector("#questionCount"),
  pointsPerQuestion: document.querySelector("#pointsPerQuestion"),
  optionCount: document.querySelector("#optionCount"),
  axisName: document.querySelector("#axisName"),
  addAxisBtn: document.querySelector("#addAxisBtn"),
  excelInput: document.querySelector("#excelInput"),
  importStatus: document.querySelector("#importStatus"),
  projectStatus: document.querySelector("#projectStatus"),
  keyTable: document.querySelector("#keyTable"),
  fileInput: document.querySelector("#fileInput"),
  processBatchBtn: document.querySelector("#processBatchBtn"),
  submissionStrip: document.querySelector("#submissionStrip"),
  batchQueue: document.querySelector("#batchQueue"),
  previewStage: document.querySelector("#previewStage"),
  studentName: document.querySelector("#studentName"),
  bulkAnswers: document.querySelector("#bulkAnswers"),
  scanOmrBtn: document.querySelector("#scanOmrBtn"),
  scanStatus: document.querySelector("#scanStatus"),
  omrAlerts: document.querySelector("#omrAlerts"),
  applyBulkBtn: document.querySelector("#applyBulkBtn"),
  clearAnswersBtn: document.querySelector("#clearAnswersBtn"),
  gradeBtn: document.querySelector("#gradeBtn"),
  answersGrid: document.querySelector("#answersGrid"),
  studentsMetric: document.querySelector("#studentsMetric"),
  courseAverageMetric: document.querySelector("#courseAverageMetric"),
  coursePointsMetric: document.querySelector("#coursePointsMetric"),
  scorePill: document.querySelector("#scorePill"),
  axisResults: document.querySelector("#axisResults"),
  courseTable: document.querySelector("#courseTable"),
  axisChart: document.querySelector("#axisChart"),
  studentDetailTitle: document.querySelector("#studentDetailTitle"),
  studentDetailHint: document.querySelector("#studentDetailHint"),
  studentScore: document.querySelector("#studentScore"),
  studentCorrectMetric: document.querySelector("#studentCorrectMetric"),
  studentOmittedMetric: document.querySelector("#studentOmittedMetric"),
  studentWeakAxisMetric: document.querySelector("#studentWeakAxisMetric"),
  studentAxisDetail: document.querySelector("#studentAxisDetail"),
  studentQuestionGrid: document.querySelector("#studentQuestionGrid"),
  exportExcelBtn: document.querySelector("#exportExcelBtn"),
  printReportBtn: document.querySelector("#printReportBtn"),
  printSheetBtn: document.querySelector("#printSheetBtn"),
  saveProjectBtn: document.querySelector("#saveProjectBtn"),
  clearProjectBtn: document.querySelector("#clearProjectBtn")
};

els.tabButtons = [...document.querySelectorAll("[data-tab]")];
els.tabPanels = [...document.querySelectorAll("[data-panel]")];

function normalizeState() {
  state.questionCount = clamp(Number(els.questionCount.value), 1, 80);
  state.optionCount = clamp(Number(els.optionCount.value), 4, 5);
  state.pointsPerQuestion = clamp(Number(els.pointsPerQuestion.value), 1, 10);

  while (state.key.length < state.questionCount) {
    const index = state.key.length;
    state.key.push({
      correct: LETTERS[index % state.optionCount],
      axis: state.axes[index % state.axes.length]
    });
  }

  state.key = state.key.slice(0, state.questionCount);
  state.key.forEach((item, index) => {
    if (!LETTERS.slice(0, state.optionCount).includes(item.correct)) {
      item.correct = LETTERS[0];
    }
    if (!state.axes.includes(item.axis)) {
      item.axis = state.axes[index % state.axes.length];
    }
  });

  state.submissions.forEach((submission) => {
    submission.answers = fitAnswers(submission.answers);
  });
}

function clamp(value, min, max) {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function fitAnswers(answers = []) {
  return Array.from({ length: state.questionCount }, (_, index) => {
    const value = answers[index] || "";
    return LETTERS.slice(0, state.optionCount).includes(value) ? value : "";
  });
}

function activeSubmission() {
  return state.submissions.find((item) => item.id === state.activeSubmissionId) || null;
}

function renderAll() {
  normalizeState();
  renderTabs();
  renderKeyTable();
  renderSubmissions();
  renderBatchQueue();
  renderPreview();
  renderAnswerGrid();
  renderOmrAlerts();
  renderCourseResults();
  renderIcons();
  scheduleProjectSave();
}

function renderTabs() {
  els.tabButtons.forEach((button) => {
    const active = button.dataset.tab === state.activeTab;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });

  els.tabPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === state.activeTab);
  });
}

function setActiveTab(tab) {
  state.activeTab = tab;
  renderTabs();
  renderIcons();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderKeyTable() {
  els.keyTable.innerHTML = "";
  state.key.forEach((item, index) => {
    const row = document.createElement("tr");
    const questionCell = document.createElement("td");
    const correctCell = document.createElement("td");
    const axisCell = document.createElement("td");
    const axisSelect = document.createElement("select");

    questionCell.textContent = index + 1;
    correctCell.append(createOptionGroup(item.correct, (value) => {
      state.key[index].correct = value;
      state.lastResult = null;
      renderAll();
    }));

    state.axes.forEach((axis) => {
      const option = document.createElement("option");
      option.value = axis;
      option.textContent = axis;
      option.selected = axis === item.axis;
      axisSelect.append(option);
    });

    axisSelect.addEventListener("change", () => {
      state.key[index].axis = axisSelect.value;
      state.lastResult = null;
      renderAll();
    });

    axisCell.append(axisSelect);
    row.append(questionCell, correctCell, axisCell);
    els.keyTable.append(row);
  });
}

function createOptionGroup(selectedValue, onSelect) {
  const group = document.createElement("div");
  group.className = "option-group";

  LETTERS.slice(0, state.optionCount).forEach((letter) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = letter;
    button.className = letter === selectedValue ? "active" : "";
    button.setAttribute("aria-pressed", String(letter === selectedValue));
    button.addEventListener("click", () => onSelect(letter));
    group.append(button);
  });

  return group;
}

function renderSubmissions() {
  els.submissionStrip.innerHTML = "";

  state.submissions.forEach((submission) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `submission-chip${submission.id === state.activeSubmissionId ? " active" : ""}`;
    chip.innerHTML = `<strong>${escapeHtml(submission.student || submission.fileName)}</strong><span>${escapeHtml(submission.fileName)}</span>`;
    chip.addEventListener("click", () => {
      state.activeSubmissionId = submission.id;
      state.lastResult = null;
      renderAll();
    });
    els.submissionStrip.append(chip);
  });
}

function renderBatchQueue() {
  els.batchQueue.innerHTML = "";
  els.processBatchBtn.disabled = state.batchProcessing || !state.submissions.some(canOmrScan);

  if (!state.submissions.length) {
    const empty = document.createElement("div");
    empty.className = "batch-empty";
    empty.textContent = "Carga varias fotos para asignarlas a alumnos y procesarlas en lote.";
    els.batchQueue.append(empty);
    return;
  }

  state.submissions.forEach((submission) => {
    const row = document.createElement("div");
    row.className = "batch-row";

    const file = document.createElement("div");
    file.className = "batch-file";
    file.innerHTML = `<strong>${escapeHtml(submission.student || "Sin alumno")}</strong><span>${escapeHtml(submission.fileName)}</span>`;

    const studentSelect = document.createElement("select");
    studentSelect.append(new Option("Seleccionar alumno", ""));
    rosterNames().forEach((name) => {
      studentSelect.append(new Option(name, name, false, name === submission.student));
    });
    if (submission.student && ![...studentSelect.options].some((option) => option.value === submission.student)) {
      studentSelect.append(new Option(submission.student, submission.student, false, true));
    }
    studentSelect.addEventListener("change", () => {
      submission.student = studentSelect.value;
      renderSubmissions();
      renderBatchQueue();
      if (submission.id === state.activeSubmissionId) els.studentName.value = submission.student || "";
    });

    const status = document.createElement("span");
    const statusKind = submission.scanStatus || "pending";
    status.className = `batch-status ${statusKind}`;
    status.textContent = scanStatusLabel(statusKind);
    if (submission.scanError) status.title = submission.scanError;

    const confidence = document.createElement("span");
    confidence.className = "confidence";
    confidence.textContent = submission.scanConfidence ? `${submission.scanConfidence}%` : "-";

    const review = document.createElement("button");
    review.type = "button";
    review.className = "icon-button";
    review.title = "Revisar hoja";
    review.setAttribute("aria-label", "Revisar hoja");
    review.innerHTML = '<i data-lucide="eye" aria-hidden="true"></i>';
    review.addEventListener("click", () => {
      state.activeSubmissionId = submission.id;
      renderAll();
    });

    row.append(file, studentSelect, status, confidence, review);
    els.batchQueue.append(row);
  });
}

function rosterNames() {
  return [...new Set(state.courseStudents.map((student) => student.student).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
}

function canOmrScan(submission) {
  return submission.url && !(submission.fileType === "application/pdf" || submission.fileName.toLowerCase().endsWith(".pdf"));
}

function scanStatusLabel(status) {
  return {
    pending: "Pendiente",
    processing: "Leyendo",
    ok: "Lista",
    warn: "Revisar",
    bad: "Error"
  }[status] || "Pendiente";
}

function renderPreview() {
  const submission = activeSubmission();
  els.previewStage.innerHTML = "";

  if (!submission) {
    const empty = document.createElement("div");
    empty.className = "empty-preview";
    empty.innerHTML = "<strong>Sin archivo</strong><span>Carga una foto o PDF para revisar la hoja.</span>";
    els.previewStage.append(empty);
    els.studentName.value = "";
    return;
  }

  els.studentName.value = submission.student || "";

  if (!submission.url) {
    const empty = document.createElement("div");
    empty.className = "empty-preview";
    empty.innerHTML = "<strong>Alumno importado</strong><span>No hay imagen asociada a esta fila del curso.</span>";
    els.previewStage.append(empty);
    return;
  }

  if (submission.fileType === "application/pdf" || submission.fileName.toLowerCase().endsWith(".pdf")) {
    const object = document.createElement("object");
    object.data = submission.url;
    object.type = "application/pdf";
    object.innerHTML = "<p>PDF cargado.</p>";
    els.previewStage.append(object);
    return;
  }

  if (submission.scanCanvasUrl) {
    const canvasImage = document.createElement("img");
    canvasImage.src = submission.scanCanvasUrl;
    canvasImage.alt = `Lectura OMR ${submission.fileName}`;
    els.previewStage.append(canvasImage);
    return;
  }

  const image = document.createElement("img");
  image.src = submission.url;
  image.alt = `Hoja de respuestas ${submission.fileName}`;
  els.previewStage.append(image);
}

function setScanStatus(message, type = "") {
  els.scanStatus.textContent = message;
  els.scanStatus.className = `scan-status${type ? ` ${type}` : ""}`;
}

function renderAnswerGrid() {
  const submission = activeSubmission();
  els.answersGrid.innerHTML = "";
  els.bulkAnswers.value = submission ? submission.answers.map((value, index) => `${index + 1}:${value || "-"}`).join(" ") : "";

  if (!submission) return;

  submission.answers.forEach((answer, index) => {
    const item = document.createElement("div");
    const confidence = submission.questionConfidence?.[index] || 0;
    const flag = submission.questionFlags?.[index] || "";
    item.className = `answer-item ${flag ? `flag-${flag}` : ""}`;
    const label = document.createElement("span");
    label.innerHTML = `<strong>${index + 1}</strong><small>${confidence ? `${confidence}%` : "-"}</small>`;
    item.append(label, createOptionGroup(answer, (value) => {
      submission.answers[index] = submission.answers[index] === value ? "" : value;
      submission.questionFlags = submission.questionFlags || [];
      submission.questionConfidence = submission.questionConfidence || [];
      submission.questionFlags[index] = "manual";
      submission.questionConfidence[index] = 100;
      state.lastResult = null;
      upsertCourseStudent(gradeAnswers(submission.answers, {
        student: submission.student,
        fileName: submission.fileName
      }));
      renderAll();
    }));
    els.answersGrid.append(item);
  });
}

function renderOmrAlerts() {
  const submission = activeSubmission();
  els.omrAlerts.innerHTML = "";

  if (!submission || !submission.questionFlags?.length) {
    const empty = document.createElement("div");
    empty.className = "omr-alert empty";
    empty.textContent = "Sin alertas OMR para esta hoja.";
    els.omrAlerts.append(empty);
    return;
  }

  const alerts = submission.questionFlags
    .map((flag, index) => ({ flag, index }))
    .filter((item) => ["low", "empty", "multi"].includes(item.flag));

  if (!alerts.length) {
    const ok = document.createElement("div");
    ok.className = "omr-alert ok";
    ok.textContent = "Lectura revisada sin alertas pendientes.";
    els.omrAlerts.append(ok);
    return;
  }

  alerts.slice(0, 10).forEach(({ flag, index }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `omr-alert ${flag}`;
    button.textContent = `P${index + 1}: ${omrFlagLabel(flag)} (${submission.questionConfidence?.[index] || 0}%)`;
    button.addEventListener("click", () => scrollToAnswer(index + 1));
    els.omrAlerts.append(button);
  });

  if (alerts.length > 10) {
    const more = document.createElement("div");
    more.className = "omr-alert empty";
    more.textContent = `+${alerts.length - 10} alertas mas`;
    els.omrAlerts.append(more);
  }
}

function omrFlagLabel(flag) {
  return {
    low: "baja confianza",
    empty: "sin marca",
    multi: "posible doble marca",
    manual: "corregida"
  }[flag] || "revisar";
}

function scrollToAnswer(questionNumber) {
  const answerItem = els.answersGrid.children[questionNumber - 1];
  if (!answerItem) return;
  answerItem.scrollIntoView({ behavior: "smooth", block: "center" });
  answerItem.animate([
    { outlineColor: "rgba(183, 121, 31, 0)", outlineWidth: "0" },
    { outlineColor: "rgba(183, 121, 31, 0.9)", outlineWidth: "3px" },
    { outlineColor: "rgba(183, 121, 31, 0)", outlineWidth: "0" }
  ], { duration: 1200, easing: "ease-out" });
}

function renderCourseResults() {
  const summary = calculateCourseSummary();
  els.studentsMetric.textContent = summary.students;
  els.courseAverageMetric.textContent = `${summary.average}%`;
  els.coursePointsMetric.textContent = `${summary.correct}/${summary.total}`;
  els.scorePill.textContent = `${summary.average}% curso`;

  els.axisResults.innerHTML = "";
  summary.axes.forEach((axis) => {
    const row = document.createElement("div");
    row.className = "axis-row";
    row.innerHTML = `
      <strong>${escapeHtml(axis.name)}</strong>
      <div class="bar-track"><div class="bar-fill" style="width: ${axis.percent}%"></div></div>
      <span>${axis.correct}/${axis.total}</span>
    `;
  els.axisResults.append(row);
  });

  if (!state.courseStudents.some((student) => student.key === state.selectedStudentKey)) {
    state.selectedStudentKey = state.courseStudents[0]?.key || null;
  }

  els.courseTable.innerHTML = "";
  state.courseStudents.forEach((student, index) => {
    const row = document.createElement("tr");
    row.className = `course-table-row${student.key === state.selectedStudentKey ? " selected" : ""}`;
    const statusClass = student.percent >= 70 ? "status-ok" : student.percent >= 50 ? "status-empty" : "status-bad";
    row.innerHTML = `
      <td>${index + 1}</td>
      <td>${escapeHtml(student.student || "Sin nombre")}</td>
      <td>${student.correct}/${student.total}</td>
      <td>${student.percent}%</td>
      <td class="${statusClass}">${student.percent >= 70 ? "Logrado" : student.percent >= 50 ? "En desarrollo" : "Bajo logro"}</td>
    `;
    row.addEventListener("click", () => loadCourseStudent(student));
    els.courseTable.append(row);
  });

  renderAxisChart(summary.axes);
  renderStudentDetail();
}

function calculateCourseSummary() {
  const axisMap = new Map();
  let correct = 0;
  let total = 0;

  state.courseStudents.forEach((student) => {
    correct += student.correct;
    total += student.total;
    student.axes.forEach((axis) => {
      const current = axisMap.get(axis.name) || { name: axis.name, correct: 0, total: 0, percent: 0 };
      current.correct += axis.correct;
      current.total += axis.total;
      axisMap.set(axis.name, current);
    });
  });

  const axes = state.axes.map((name) => {
    const axis = axisMap.get(name) || { name, correct: 0, total: 0, percent: 0 };
    return {
      ...axis,
      percent: axis.total ? Math.round((axis.correct / axis.total) * 100) : 0
    };
  });

  return {
    students: state.courseStudents.length,
    correct,
    total,
    average: total ? Math.round((correct / total) * 100) : 0,
    axes
  };
}

function renderStudentDetail() {
  const student = state.courseStudents.find((item) => item.key === state.selectedStudentKey)
    || state.courseStudents[0]
    || null;

  if (student && !state.selectedStudentKey) {
    state.selectedStudentKey = student.key;
  }

  if (!student) {
    els.studentDetailTitle.textContent = "Selecciona un alumno";
    els.studentDetailHint.textContent = "Importa un Excel o agrega hojas corregidas para ver el detalle.";
    els.studentScore.textContent = "0%";
    els.studentCorrectMetric.textContent = "0/0";
    els.studentOmittedMetric.textContent = "0";
    els.studentWeakAxisMetric.textContent = "-";
    els.studentAxisDetail.innerHTML = "";
    els.studentQuestionGrid.innerHTML = "";
    return;
  }

  const omitted = student.detail.filter((item) => item.status === "Sin respuesta").length;
  const weakAxis = [...student.axes].sort((a, b) => a.percent - b.percent)[0];
  const incorrect = student.detail.filter((item) => item.status === "Incorrecta").length;

  els.studentDetailTitle.textContent = student.student || "Sin nombre";
  els.studentDetailHint.textContent = `${student.testName || els.testName.value} - ${incorrect} incorrectas`;
  els.studentScore.textContent = `${student.percent}%`;
  els.studentCorrectMetric.textContent = `${student.correct}/${student.total}`;
  els.studentOmittedMetric.textContent = omitted;
  els.studentWeakAxisMetric.textContent = weakAxis ? `${weakAxis.name} (${weakAxis.percent}%)` : "-";

  els.studentAxisDetail.innerHTML = "";
  student.axes.forEach((axis) => {
    const card = document.createElement("div");
    card.className = "student-axis-card";
    card.innerHTML = `
      <span>${axis.correct}/${axis.total} correctas</span>
      <strong>${escapeHtml(axis.name)}</strong>
      <div class="bar-track"><div class="bar-fill" style="width: ${axis.percent}%"></div></div>
      <span>${axis.percent}% de logro</span>
    `;
    els.studentAxisDetail.append(card);
  });

  els.studentQuestionGrid.innerHTML = "";
  student.detail.forEach((item) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = `question-tile ${questionStatusClass(item.status)}`;
    tile.title = `${item.axis}: respuesta ${item.answer || "sin respuesta"}, correcta ${item.correct}`;
    tile.innerHTML = `
      <strong>P${item.question} · ${escapeHtml(item.status)}</strong>
      <span>Resp: ${escapeHtml(item.answer || "-")}</span>
      <span>Correcta: ${escapeHtml(item.correct)}</span>
    `;
    tile.addEventListener("click", () => focusStudentQuestion(student, item.question));
    els.studentQuestionGrid.append(tile);
  });
}

function questionStatusClass(status) {
  if (status === "Correcta") return "correct";
  if (status === "Sin respuesta") return "empty";
  return "incorrect";
}

function focusStudentQuestion(student, questionNumber) {
  loadCourseStudent(student);
  const answerItem = els.answersGrid.children[questionNumber - 1];
  if (answerItem) {
    answerItem.scrollIntoView({ behavior: "smooth", block: "center" });
    answerItem.animate([
      { outlineColor: "rgba(33, 86, 165, 0)", outlineWidth: "0" },
      { outlineColor: "rgba(33, 86, 165, 0.8)", outlineWidth: "3px" },
      { outlineColor: "rgba(33, 86, 165, 0)", outlineWidth: "0" }
    ], { duration: 1200, easing: "ease-out" });
  }
}

function gradeCurrent(store = true) {
  normalizeState();
  const submission = activeSubmission();
  const answers = submission ? submission.answers : fitAnswers([]);
  const result = gradeAnswers(answers, {
    student: submission?.student || "",
    fileName: submission?.fileName || ""
  });

  if (store) state.lastResult = result;
  return result;
}

function gradeAnswers(answers, meta = {}) {
  let correct = 0;
  const axisMap = new Map();

  const detail = state.key.map((item, index) => {
    const answer = answers[index] || "";
    const isCorrect = answer === item.correct;
    const status = answer ? (isCorrect ? "Correcta" : "Incorrecta") : "Sin respuesta";
    const axis = axisMap.get(item.axis) || { name: item.axis, total: 0, correct: 0, percent: 0 };

    axis.total += 1;
    if (isCorrect) {
      correct += 1;
      axis.correct += 1;
    }
    axisMap.set(item.axis, axis);

    return {
      question: index + 1,
      answer,
      correct: item.correct,
      axis: item.axis,
      status
    };
  });

  const axes = [...axisMap.values()].map((axis) => ({
    ...axis,
    percent: axis.total ? Math.round((axis.correct / axis.total) * 100) : 0
  }));

  const result = {
    student: meta.student || "",
    fileName: meta.fileName || "",
    testName: els.testName.value.trim(),
    courseName: els.courseName.value.trim(),
    total: state.questionCount,
    correct,
    percent: state.questionCount ? Math.round((correct / state.questionCount) * 100) : 0,
    points: correct * state.pointsPerQuestion,
    axes,
    detail
  };
  return result;
}

function upsertCourseStudent(result) {
  const key = studentKey(result.student || result.fileName);
  const existingIndex = state.courseStudents.findIndex((student) => student.key === key);
  const next = { ...result, key };
  state.selectedStudentKey = key;

  if (existingIndex >= 0) {
    state.courseStudents[existingIndex] = next;
  } else {
    state.courseStudents.push(next);
  }

  state.courseStudents.sort((a, b) => a.student.localeCompare(b.student, "es"));
}

function studentKey(value) {
  return slug(value || `alumno-${state.courseStudents.length + 1}`) || `alumno-${Date.now()}`;
}

function loadCourseStudent(student) {
  let submission = state.submissions.find((item) => studentKey(item.student) === student.key);
  if (!submission) {
    submission = {
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      fileName: student.fileName || "Importado desde Excel",
      fileType: "",
      url: "",
      file: null,
      student: student.student,
      answers: fitAnswers(student.detail.map((item) => item.answer)),
      scanCanvasUrl: "",
      scanStatus: "ok",
      scanConfidence: student.percent,
      questionConfidence: student.detail.map((item) => item.answer ? 100 : 0),
      questionFlags: student.detail.map((item) => item.answer ? "ok" : "empty"),
      scanError: "",
      markersFound: false
    };
    state.submissions.push(submission);
  }

  state.activeSubmissionId = submission.id;
  state.selectedStudentKey = student.key;
  renderAll();
}

function parseAnswers(text) {
  const clean = text.toUpperCase();
  const valid = LETTERS.slice(0, state.optionCount);
  const answers = [];

  const keyed = [...clean.matchAll(/(?:^|\D)(\d{1,2})\s*[:.)-]?\s*([A-E])(?=\D|$)/g)];
  if (keyed.length) {
    const next = fitAnswers([]);
    keyed.forEach((match) => {
      const question = Number(match[1]) - 1;
      const answer = match[2];
      if (question >= 0 && question < state.questionCount && valid.includes(answer)) {
        next[question] = answer;
      }
    });
    return next;
  }

  [...clean].forEach((char) => {
    if (valid.includes(char)) answers.push(char);
  });
  return fitAnswers(answers);
}

function addFiles(files) {
  [...files].forEach((file) => {
    const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    state.submissions.push({
      id,
      fileName: file.name,
      fileType: file.type,
      url: URL.createObjectURL(file),
      file,
      student: file.name.replace(/\.[^.]+$/, ""),
      answers: fitAnswers([]),
      scanCanvasUrl: "",
      scanStatus: "pending",
      scanConfidence: 0,
      questionConfidence: [],
      questionFlags: [],
      scanError: "",
      markersFound: false
    });
    state.activeSubmissionId = id;
  });
  state.lastResult = null;
  state.activeTab = "scan";
  renderAll();
}

function setImportStatus(message, type = "") {
  els.importStatus.textContent = message;
  els.importStatus.className = `import-status${type ? ` ${type}` : ""}`;
}

function setProjectStatus(message, type = "") {
  els.projectStatus.textContent = message;
  els.projectStatus.className = `project-status${type ? ` ${type}` : ""}`;
}

function scheduleProjectSave() {
  if (state.isRestoring) return;
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => saveProject(false), 500);
}

function saveProject(showStatus = true) {
  try {
    const payload = serializeProject();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    const savedAt = new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
    setProjectStatus(`Proyecto guardado a las ${savedAt}.`, "ok");
    if (showStatus) setImportStatus("Proyecto guardado localmente en este navegador.", "ok");
  } catch (error) {
    setProjectStatus("No pude guardar el proyecto. Puede que el navegador no tenga espacio disponible.", "bad");
  }
}

function serializeProject() {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    courseName: els.courseName.value.trim(),
    testName: els.testName.value.trim(),
    questionCount: state.questionCount,
    optionCount: state.optionCount,
    pointsPerQuestion: state.pointsPerQuestion,
    axes: state.axes,
    key: state.key,
    courseStudents: state.courseStudents,
    selectedStudentKey: state.selectedStudentKey,
    activeSubmissionId: state.activeSubmissionId,
    activeTab: state.activeTab,
    submissions: state.submissions.map((submission) => ({
      id: submission.id,
      fileName: submission.fileName,
      fileType: submission.fileType,
      student: submission.student,
      answers: submission.answers,
      scanStatus: submission.scanStatus,
      scanConfidence: submission.scanConfidence,
      questionConfidence: submission.questionConfidence || [],
      questionFlags: submission.questionFlags || [],
      scanError: submission.scanError,
      markersFound: submission.markersFound
    }))
  };
}

function restoreProject() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setProjectStatus("Autoguardado listo.", "");
      return false;
    }

    state.isRestoring = true;
    const payload = JSON.parse(raw);
    els.courseName.value = payload.courseName || els.courseName.value;
    els.testName.value = payload.testName || els.testName.value;
    els.questionCount.value = payload.questionCount || els.questionCount.value;
    els.optionCount.value = payload.optionCount || els.optionCount.value;
    els.pointsPerQuestion.value = payload.pointsPerQuestion || els.pointsPerQuestion.value;
    state.questionCount = clamp(Number(payload.questionCount), 1, 80);
    state.optionCount = clamp(Number(payload.optionCount), 4, 5);
    state.pointsPerQuestion = clamp(Number(payload.pointsPerQuestion), 1, 10);
    state.axes = Array.isArray(payload.axes) && payload.axes.length ? payload.axes : [...DEFAULT_AXES];
    state.key = Array.isArray(payload.key) ? payload.key : [];
    state.courseStudents = Array.isArray(payload.courseStudents) ? payload.courseStudents : [];
    state.selectedStudentKey = payload.selectedStudentKey || state.courseStudents[0]?.key || null;
    state.activeTab = payload.activeTab || (state.courseStudents.length ? "results" : "setup");
    state.submissions = Array.isArray(payload.submissions)
      ? payload.submissions.map((submission) => ({
        ...submission,
        url: "",
        file: null,
        scanCanvasUrl: "",
        answers: fitAnswers(submission.answers || []),
        questionConfidence: submission.questionConfidence || [],
        questionFlags: submission.questionFlags || []
      }))
      : [];
    state.activeSubmissionId = payload.activeSubmissionId || state.submissions[0]?.id || null;

    const savedAt = payload.savedAt ? new Date(payload.savedAt).toLocaleString("es-CL") : "una sesion anterior";
    setProjectStatus(`Proyecto restaurado desde ${savedAt}.`, "ok");
    return true;
  } catch (error) {
    setProjectStatus("Habia un proyecto guardado, pero no pude leerlo.", "bad");
    return false;
  } finally {
    state.isRestoring = false;
  }
}

function clearSavedProject() {
  try {
    clearTimeout(state.saveTimer);
    localStorage.removeItem(STORAGE_KEY);
    setProjectStatus("Guardado local eliminado. El proyecto abierto sigue en pantalla.", "warn");
  } catch (error) {
    setProjectStatus("No pude eliminar el guardado local en este navegador.", "bad");
  }
}

async function importExcelFile(file) {
  if (!window.XLSX) {
    setImportStatus("No se cargo SheetJS. Revisa la conexion a internet o descarga la libreria localmente.", "bad");
    return;
  }

  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const imported = importCourseWorkbook(workbook, file.name);
    setImportStatus(`Excel importado: ${imported.students} alumnos, ${imported.questions} preguntas, ${imported.axes} ejes.`, "ok");
    state.activeTab = "results";
    renderAll();
  } catch (error) {
    setImportStatus(error.message || "No pude importar el Excel.", "bad");
  }
}

function importCourseWorkbook(workbook, fileName) {
  const answerSheetName = workbook.SheetNames.find((name) => name.trim().toUpperCase() === "RESULTADOS")
    || workbook.SheetNames.find((name) => name.toUpperCase().includes("RESPUEST"))
    || workbook.SheetNames[0];
  const sheet = workbook.Sheets[answerSheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
  const questionRowIndex = rows.findIndex((row) => countQuestionCells(row) >= 5);

  if (questionRowIndex <= 0) {
    throw new Error("No encontre una fila con numeros de pregunta en el Excel.");
  }

  const keyRow = rows[questionRowIndex - 1] || [];
  const questionRow = rows[questionRowIndex] || [];
  const questionColumns = questionRow
    .map((value, column) => ({ value: Number(value), column }))
    .filter((item) => item.column >= 2 && Number.isFinite(item.value) && item.value > 0);

  if (!questionColumns.length) {
    throw new Error("El Excel no trae columnas de preguntas desde la columna C.");
  }

  const axisMap = readAxisMapFromWorkbook(workbook);
  const importedAxes = [...new Set(questionColumns.map((item) => axisMap.get(item.value) || `Eje ${Math.ceil(item.value / 10)}`))];
  state.axes = importedAxes.length ? importedAxes : [...DEFAULT_AXES];
  state.questionCount = questionColumns.length;
  els.questionCount.value = state.questionCount;

  const correctLetters = questionColumns.map((item, index) => {
    const value = normalizeLetter(keyRow[item.column]);
    return value || LETTERS[index % state.optionCount];
  });
  const maxOption = Math.max(...correctLetters.map((letter) => LETTERS.indexOf(letter) + 1));
  state.optionCount = clamp(Math.max(maxOption, state.optionCount), 4, 5);
  els.optionCount.value = state.optionCount;

  state.key = questionColumns.map((item, index) => ({
    correct: correctLetters[index],
    axis: axisMap.get(item.value) || state.axes[index % state.axes.length]
  }));

  const courseName = String(keyRow[0] || rows[questionRowIndex - 1]?.[0] || "").trim();
  if (courseName) els.courseName.value = courseName;
  if (!els.testName.value.trim() || els.testName.value === "Ensayo diagnostico") {
    els.testName.value = fileName.replace(/\.[^.]+$/, "");
  }

  state.courseStudents = [];
  state.selectedStudentKey = null;
  rows.slice(questionRowIndex + 1).forEach((row) => {
    const student = String(row[1] || "").trim();
    if (!student) return;
    const answers = questionColumns.map((item, index) => normalizeAnswerCell(row[item.column], state.key[index].correct));
    const result = gradeAnswers(answers, { student, fileName });
    upsertCourseStudent(result);
  });
  state.selectedStudentKey = state.courseStudents[0]?.key || null;

  return {
    students: state.courseStudents.length,
    questions: state.questionCount,
    axes: state.axes.length
  };
}

function countQuestionCells(row = []) {
  return row.filter((value, index) => index >= 2 && Number.isFinite(Number(value)) && Number(value) > 0).length;
}

function readAxisMapFromWorkbook(workbook) {
  const axisSheetName = workbook.SheetNames.find((name) => name.toUpperCase().includes("EJE"));
  const axisMap = new Map();
  if (!axisSheetName) return axisMap;

  const sheet = workbook.Sheets[axisSheetName];
  const merges = sheet["!merges"] || [];
  merges
    .filter((merge) => merge.s.r === 1 && merge.s.c >= 2)
    .forEach((merge) => {
      const axisName = String(cellValue(sheet, merge.s.r, merge.s.c) || "").trim();
      if (!axisName) return;
      for (let column = merge.s.c; column <= merge.e.c; column += 1) {
        const question = Number(cellValue(sheet, 2, column));
        if (Number.isFinite(question) && question > 0) axisMap.set(question, axisName);
      }
    });

  if (axisMap.size) return axisMap;

  let currentAxis = "";
  for (let column = 2; column < 120; column += 1) {
    const label = String(cellValue(sheet, 1, column) || "").trim();
    if (label) currentAxis = label;
    const question = Number(cellValue(sheet, 2, column));
    if (currentAxis && Number.isFinite(question) && question > 0) axisMap.set(question, currentAxis);
  }

  return axisMap;
}

function cellValue(sheet, row, column) {
  const cell = sheet[XLSX.utils.encode_cell({ r: row, c: column })];
  return cell ? cell.v : "";
}

function normalizeLetter(value) {
  const letter = String(value ?? "").trim().toUpperCase();
  return LETTERS.includes(letter) ? letter : "";
}

function normalizeAnswerCell(value, correctLetter) {
  const letter = normalizeLetter(value);
  if (letter) return letter;

  const numeric = Number(value);
  if (numeric === 1) return correctLetter;
  return "";
}

async function scanActiveSheet() {
  const submission = activeSubmission();
  if (!submission) {
    setScanStatus("Carga una foto antes de usar el motor OMR.", "warn");
    return;
  }

  if (!canOmrScan(submission)) {
    setScanStatus("Para PDF falta integrar PDF.js. Por ahora convierte el PDF a imagen o sube una foto.", "warn");
    return;
  }

  setScanStatus("Leyendo burbujas de la hoja...", "");

  try {
    const scan = await scanSubmission(submission);
    renderAll();

    const markerText = scan.markersFound ? "con marcadores" : "sin marcadores";
    const message = `Lectura OMR ${markerText}: ${scan.filledCount}/${state.questionCount} respuestas detectadas, confianza promedio ${scan.averageConfidence}%.`;
    setScanStatus(message, scan.markersFound && scan.averageConfidence >= 55 ? "ok" : "warn");
  } catch (error) {
    submission.scanStatus = "bad";
    submission.scanError = error.message || "No pude leer la hoja.";
    renderBatchQueue();
    setScanStatus(error.message || "No pude leer la hoja. Revisa que sea una foto clara de la hoja imprimible.", "bad");
  }
}

async function scanSubmission(submission) {
  submission.scanStatus = "processing";
  submission.scanError = "";
  renderBatchQueue();

  const scan = await detectAnswersFromImage(submission.url);
  submission.answers = fitAnswers(scan.answers);
  submission.scanCanvasUrl = scan.previewUrl;
  submission.scanConfidence = scan.averageConfidence;
  submission.questionConfidence = scan.confidences;
  submission.questionFlags = scan.flags;
  submission.markersFound = scan.markersFound;
  submission.scanStatus = scan.markersFound && scan.averageConfidence >= 55 && !scan.flags.some((flag) => ["low", "multi"].includes(flag)) ? "ok" : "warn";
  submission.scanError = submission.scanStatus === "warn" ? "Lectura con baja confianza. Revisa la hoja antes de cerrar el curso." : "";
  state.lastResult = gradeAnswers(submission.answers, {
    student: submission.student,
    fileName: submission.fileName
  });
  upsertCourseStudent(state.lastResult);
  return scan;
}

async function processBatchSubmissions() {
  const queue = state.submissions.filter(canOmrScan);
  if (!queue.length) {
    setScanStatus("No hay imagenes para procesar en lote.", "warn");
    return;
  }

  state.batchProcessing = true;
  renderAll();
  let processed = 0;
  let review = 0;
  let failed = 0;

  for (const submission of queue) {
    state.activeSubmissionId = submission.id;
    setScanStatus(`Procesando ${processed + 1}/${queue.length}: ${submission.fileName}`, "");

    try {
      await scanSubmission(submission);
      if (submission.scanStatus === "warn") review += 1;
      processed += 1;
    } catch (error) {
      failed += 1;
      submission.scanStatus = "bad";
      submission.scanError = error.message || "No pude leer esta hoja.";
    }

    renderAll();
    await waitFrame();
  }

  state.batchProcessing = false;
  state.activeTab = "results";
  renderAll();

  const type = failed ? "bad" : review ? "warn" : "ok";
  setScanStatus(`Lote terminado: ${processed} hojas leidas, ${review} para revisar, ${failed} con error.`, type);
}

function waitFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No pude abrir la imagen cargada."));
    image.src = url;
  });
}

async function detectAnswersFromImage(url) {
  normalizeState();
  const image = await loadImage(url);
  const maxSide = 1800;
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

  const prepared = normalizeOmrCanvas(canvas);
  const scanCanvas = prepared.canvas;
  const scanCtx = scanCanvas.getContext("2d", { willReadFrequently: true });
  const imageData = scanCtx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
  const darkness = buildDarknessMap(imageData);
  const table = findAnswerTable(darkness, scanCanvas.width, scanCanvas.height);

  if (!table) {
    throw new Error("No encontre la tabla de respuestas. Usa la hoja nueva con marcadores y una foto con las cuatro esquinas visibles.");
  }

  const answers = [];
  const confidences = [];
  const flags = [];
  const options = LETTERS.slice(0, state.optionCount);
  const rowCenters = centersFromLines(table.hLines).slice(1);
  const colCenters = centersFromLines(table.vLines).slice(1);

  for (let question = 0; question < state.questionCount; question += 1) {
    const y = rowCenters[question];
    const scores = options.map((_, optionIndex) => {
      const x = colCenters[optionIndex];
      return bubbleScore(darkness, scanCanvas.width, scanCanvas.height, x, y, table.cellWidth, table.cellHeight);
    });
    const best = scores.reduce((winner, score, index) => score.fill > scores[winner].fill ? index : winner, 0);
    const sorted = [...scores].sort((a, b) => b.fill - a.fill);
    const confidence = Math.max(0, Math.round((sorted[0].fill - sorted[1].fill) * 100));
    const hasMark = sorted[0].fill > 0.18;
    const likelyMulti = sorted[1].fill > 0.16 && confidence < 12;
    const marked = hasMark && !likelyMulti && confidence >= 6;

    answers.push(marked ? options[best] : "");
    confidences.push(hasMark ? confidence : 0);
    if (!hasMark) {
      flags.push("empty");
    } else if (likelyMulti) {
      flags.push("multi");
    } else if (confidence < 22) {
      flags.push("low");
    } else {
      flags.push("ok");
    }
  }

  drawScanOverlay(scanCtx, table, answers, confidences, prepared.markersFound);

  const filledConfidences = confidences.filter(Boolean);
  const averageConfidence = filledConfidences.length
    ? Math.round(filledConfidences.reduce((sum, value) => sum + value, 0) / filledConfidences.length)
    : 0;

  return {
    answers,
    averageConfidence,
    filledCount: answers.filter(Boolean).length,
    confidences,
    flags,
    previewUrl: scanCanvas.toDataURL("image/jpeg", 0.92),
    markersFound: prepared.markersFound
  };
}

function normalizeOmrCanvas(sourceCanvas) {
  const markers = detectFiducialMarkers(sourceCanvas);
  if (!markers) {
    return { canvas: sourceCanvas, markersFound: false };
  }

  const destPoints = [
    { x: OMR_PAGE.margin + OMR_PAGE.marker / 2, y: OMR_PAGE.margin + OMR_PAGE.marker / 2 },
    { x: OMR_PAGE.width - OMR_PAGE.margin - OMR_PAGE.marker / 2, y: OMR_PAGE.margin + OMR_PAGE.marker / 2 },
    { x: OMR_PAGE.width - OMR_PAGE.margin - OMR_PAGE.marker / 2, y: OMR_PAGE.height - OMR_PAGE.margin - OMR_PAGE.marker / 2 },
    { x: OMR_PAGE.margin + OMR_PAGE.marker / 2, y: OMR_PAGE.height - OMR_PAGE.margin - OMR_PAGE.marker / 2 }
  ];
  const sourcePoints = [markers.topLeft, markers.topRight, markers.bottomRight, markers.bottomLeft];
  const matrix = computeHomography(destPoints, sourcePoints);
  const normalized = document.createElement("canvas");
  normalized.width = OMR_PAGE.width;
  normalized.height = OMR_PAGE.height;
  warpCanvas(sourceCanvas, normalized, matrix);

  return { canvas: normalized, markersFound: true };
}

function detectFiducialMarkers(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const darkness = buildDarknessMap(imageData);
  const candidates = findSquareComponents(darkness.dark, canvas.width, canvas.height);
  const topLeft = chooseCornerMarker(candidates, canvas.width, canvas.height, "topLeft");
  const topRight = chooseCornerMarker(candidates, canvas.width, canvas.height, "topRight");
  const bottomRight = chooseCornerMarker(candidates, canvas.width, canvas.height, "bottomRight");
  const bottomLeft = chooseCornerMarker(candidates, canvas.width, canvas.height, "bottomLeft");

  if (!topLeft || !topRight || !bottomRight || !bottomLeft) return null;

  const unique = new Set([topLeft.id, topRight.id, bottomRight.id, bottomLeft.id]);
  if (unique.size !== 4) return null;

  return { topLeft, topRight, bottomRight, bottomLeft };
}

function findSquareComponents(dark, width, height) {
  const visited = new Uint8Array(width * height);
  const candidates = [];
  const minDim = Math.max(8, Math.min(width, height) * 0.012);
  const maxDim = Math.min(width, height) * 0.13;
  let componentId = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const startIndex = y * width + x;
      if (!dark[startIndex] || visited[startIndex]) continue;

      componentId += 1;
      const stack = [startIndex];
      visited[startIndex] = 1;
      let area = 0;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;

      while (stack.length) {
        const index = stack.pop();
        const px = index % width;
        const py = Math.floor(index / width);
        area += 1;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;

        if (px > 0) pushDarkNeighbor(index - 1, visited, dark, stack);
        if (px < width - 1) pushDarkNeighbor(index + 1, visited, dark, stack);
        if (py > 0) pushDarkNeighbor(index - width, visited, dark, stack);
        if (py < height - 1) pushDarkNeighbor(index + width, visited, dark, stack);
      }

      const boxWidth = maxX - minX + 1;
      const boxHeight = maxY - minY + 1;
      const fill = area / (boxWidth * boxHeight);
      const aspect = boxWidth / boxHeight;

      if (
        boxWidth >= minDim &&
        boxHeight >= minDim &&
        boxWidth <= maxDim &&
        boxHeight <= maxDim &&
        aspect >= 0.65 &&
        aspect <= 1.45 &&
        fill >= 0.5
      ) {
        candidates.push({
          id: componentId,
          x: (minX + maxX) / 2,
          y: (minY + maxY) / 2,
          width: boxWidth,
          height: boxHeight,
          area,
          fill
        });
      }
    }
  }

  return candidates;
}

function pushDarkNeighbor(index, visited, dark, stack) {
  if (visited[index] || !dark[index]) return;
  visited[index] = 1;
  stack.push(index);
}

function chooseCornerMarker(candidates, width, height, corner) {
  const targets = {
    topLeft: { x: 0, y: 0, xMax: width * 0.45, yMax: height * 0.45 },
    topRight: { x: width, y: 0, xMin: width * 0.55, yMax: height * 0.45 },
    bottomRight: { x: width, y: height, xMin: width * 0.55, yMin: height * 0.55 },
    bottomLeft: { x: 0, y: height, xMax: width * 0.45, yMin: height * 0.55 }
  };
  const target = targets[corner];

  return candidates
    .filter((candidate) => {
      if (target.xMin !== undefined && candidate.x < target.xMin) return false;
      if (target.xMax !== undefined && candidate.x > target.xMax) return false;
      if (target.yMin !== undefined && candidate.y < target.yMin) return false;
      if (target.yMax !== undefined && candidate.y > target.yMax) return false;
      return true;
    })
    .map((candidate) => ({
      ...candidate,
      score: Math.hypot(candidate.x - target.x, candidate.y - target.y) - candidate.area * 0.01
    }))
    .sort((a, b) => a.score - b.score)[0] || null;
}

function computeHomography(fromPoints, toPoints) {
  const matrix = [];
  const result = [];

  fromPoints.forEach((point, index) => {
    const target = toPoints[index];
    matrix.push([point.x, point.y, 1, 0, 0, 0, -point.x * target.x, -point.y * target.x]);
    result.push(target.x);
    matrix.push([0, 0, 0, point.x, point.y, 1, -point.x * target.y, -point.y * target.y]);
    result.push(target.y);
  });

  const solved = solveLinearSystem(matrix, result);
  return [...solved, 1];
}

function solveLinearSystem(matrix, result) {
  const size = result.length;
  const augmented = matrix.map((row, index) => [...row, result[index]]);

  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    }
    [augmented[column], augmented[pivot]] = [augmented[pivot], augmented[column]];

    const divisor = augmented[column][column] || 1;
    for (let col = column; col <= size; col += 1) augmented[column][col] /= divisor;

    for (let row = 0; row < size; row += 1) {
      if (row === column) continue;
      const factor = augmented[row][column];
      for (let col = column; col <= size; col += 1) {
        augmented[row][col] -= factor * augmented[column][col];
      }
    }
  }

  return augmented.map((row) => row[size]);
}

function warpCanvas(sourceCanvas, targetCanvas, matrix) {
  const sourceCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });
  const targetCtx = targetCanvas.getContext("2d", { willReadFrequently: true });
  const source = sourceCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
  const target = targetCtx.createImageData(targetCanvas.width, targetCanvas.height);
  const [a, b, c, d, e, f, g, h] = matrix;

  for (let y = 0; y < targetCanvas.height; y += 1) {
    for (let x = 0; x < targetCanvas.width; x += 1) {
      const denominator = g * x + h * y + 1;
      const sourceX = Math.round((a * x + b * y + c) / denominator);
      const sourceY = Math.round((d * x + e * y + f) / denominator);
      const targetIndex = (y * targetCanvas.width + x) * 4;

      if (sourceX >= 0 && sourceX < sourceCanvas.width && sourceY >= 0 && sourceY < sourceCanvas.height) {
        const sourceIndex = (sourceY * sourceCanvas.width + sourceX) * 4;
        target.data[targetIndex] = source.data[sourceIndex];
        target.data[targetIndex + 1] = source.data[sourceIndex + 1];
        target.data[targetIndex + 2] = source.data[sourceIndex + 2];
        target.data[targetIndex + 3] = 255;
      } else {
        target.data[targetIndex] = 255;
        target.data[targetIndex + 1] = 255;
        target.data[targetIndex + 2] = 255;
        target.data[targetIndex + 3] = 255;
      }
    }
  }

  targetCtx.putImageData(target, 0, 0);
}

function buildDarknessMap(imageData) {
  const { data, width, height } = imageData;
  const gray = new Uint8ClampedArray(width * height);
  let sum = 0;

  for (let i = 0, pixel = 0; i < data.length; i += 4, pixel += 1) {
    const value = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    gray[pixel] = value;
    sum += value;
  }

  const average = sum / gray.length;
  const threshold = clamp(average - 42, 105, 178);
  const dark = new Uint8Array(width * height);

  for (let i = 0; i < gray.length; i += 1) {
    dark[i] = gray[i] < threshold ? 1 : 0;
  }

  return { dark, gray, threshold };
}

function findAnswerTable(darkness, width, height) {
  const neededRows = state.questionCount + 2;
  const neededCols = state.optionCount + 2;
  const rowLines = lineGroups(projectRows(darkness.dark, width, height), width * 0.22, 2);
  const rowSet = chooseRegularSequence(rowLines, neededRows);

  if (!rowSet) return null;

  const top = rowSet[0];
  const bottom = rowSet[rowSet.length - 1];
  const colLines = lineGroups(projectCols(darkness.dark, width, height, top, bottom), (bottom - top) * 0.22, 2);
  const colSet = chooseRegularSequence(colLines, neededCols);

  if (!colSet) return null;

  return {
    hLines: rowSet,
    vLines: colSet,
    top,
    bottom,
    left: colSet[0],
    right: colSet[colSet.length - 1],
    cellHeight: median(differences(rowSet)),
    cellWidth: median(differences(colSet))
  };
}

function projectRows(dark, width, height) {
  const scores = new Array(height).fill(0);
  for (let y = 0; y < height; y += 1) {
    let count = 0;
    const offset = y * width;
    for (let x = 0; x < width; x += 1) count += dark[offset + x];
    scores[y] = count;
  }
  return scores;
}

function projectCols(dark, width, height, top, bottom) {
  const scores = new Array(width).fill(0);
  const yStart = clamp(Math.floor(top), 0, height - 1);
  const yEnd = clamp(Math.ceil(bottom), 0, height - 1);

  for (let x = 0; x < width; x += 1) {
    let count = 0;
    for (let y = yStart; y <= yEnd; y += 1) count += dark[y * width + x];
    scores[x] = count;
  }
  return scores;
}

function lineGroups(scores, threshold, minSpan) {
  const groups = [];
  let start = -1;
  let sum = 0;
  let weight = 0;

  scores.forEach((score, index) => {
    if (score >= threshold) {
      if (start === -1) start = index;
      sum += index * score;
      weight += score;
      return;
    }

    if (start !== -1) {
      const end = index - 1;
      if (end - start + 1 >= minSpan) groups.push(weight ? sum / weight : (start + end) / 2);
      start = -1;
      sum = 0;
      weight = 0;
    }
  });

  if (start !== -1) {
    const end = scores.length - 1;
    if (end - start + 1 >= minSpan) groups.push(weight ? sum / weight : (start + end) / 2);
  }

  return groups;
}

function chooseRegularSequence(lines, length) {
  if (lines.length < length) return null;
  let best = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let start = 0; start <= lines.length - length; start += 1) {
    const candidate = lines.slice(start, start + length);
    const gaps = differences(candidate);
    const gap = median(gaps);
    const variance = gaps.reduce((sum, value) => sum + Math.abs(value - gap), 0) / gaps.length;
    const score = variance / Math.max(1, gap);

    if (gap > 8 && score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }

  return bestScore < 0.35 ? best : null;
}

function centersFromLines(lines) {
  const centers = [];
  for (let i = 0; i < lines.length - 1; i += 1) {
    centers.push((lines[i] + lines[i + 1]) / 2);
  }
  return centers;
}

function differences(values) {
  const list = [];
  for (let i = 1; i < values.length; i += 1) list.push(values[i] - values[i - 1]);
  return list;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function bubbleScore(darkness, width, height, centerX, centerY, cellWidth, cellHeight) {
  const radius = Math.max(5, Math.min(cellWidth, cellHeight) * 0.23);
  const innerRadius = radius * 0.62;
  const xStart = clamp(Math.floor(centerX - radius), 0, width - 1);
  const xEnd = clamp(Math.ceil(centerX + radius), 0, width - 1);
  const yStart = clamp(Math.floor(centerY - radius), 0, height - 1);
  const yEnd = clamp(Math.ceil(centerY + radius), 0, height - 1);
  let darkPixels = 0;
  let total = 0;

  for (let y = yStart; y <= yEnd; y += 1) {
    for (let x = xStart; x <= xEnd; x += 1) {
      const dx = x - centerX;
      const dy = y - centerY;
      if ((dx * dx) + (dy * dy) <= innerRadius * innerRadius) {
        total += 1;
        darkPixels += darkness.dark[y * width + x];
      }
    }
  }

  return { fill: total ? darkPixels / total : 0 };
}

function drawScanOverlay(ctx, table, answers, confidences, markersFound = false) {
  const options = LETTERS.slice(0, state.optionCount);
  const rowCenters = centersFromLines(table.hLines).slice(1);
  const colCenters = centersFromLines(table.vLines).slice(1);

  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#126b6f";
  ctx.strokeRect(table.left, table.top, table.right - table.left, table.bottom - table.top);
  ctx.font = "bold 18px Arial";
  ctx.textBaseline = "middle";
  ctx.fillStyle = markersFound ? "#15803d" : "#b7791f";
  ctx.fillText(markersFound ? "Marcadores OMR detectados" : "Lectura sin marcadores", table.left, Math.max(24, table.top - 18));

  answers.forEach((answer, questionIndex) => {
    options.forEach((option, optionIndex) => {
      const x = colCenters[optionIndex];
      const y = rowCenters[questionIndex];
      const selected = answer === option;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(7, Math.min(table.cellWidth, table.cellHeight) * 0.23), 0, Math.PI * 2);
      ctx.lineWidth = selected ? 5 : 2;
      ctx.strokeStyle = selected ? "#15803d" : "rgba(33, 86, 165, 0.45)";
      ctx.stroke();
    });

    if (answer) {
      ctx.fillStyle = "#15803d";
      ctx.fillText(`${questionIndex + 1}:${answer} ${confidences[questionIndex]}%`, table.right + 10, rowCenters[questionIndex]);
    }
  });

  ctx.restore();
}

function exportExcel() {
  if (!state.courseStudents.length) {
    setImportStatus("No hay resultados de curso para exportar.", "warn");
    return;
  }

  if (!window.XLSX) {
    exportCsvFallback();
    setImportStatus("No se cargo SheetJS. Exporte un CSV de respaldo.", "warn");
    return;
  }

  const workbook = XLSX.utils.book_new();
  const summary = calculateCourseSummary();
  const metadata = [
    ["Curso", els.courseName.value.trim()],
    ["Evaluacion", els.testName.value.trim()],
    ["Alumnos", summary.students],
    ["Promedio curso", `${summary.average}%`],
    ["Logro total", `${summary.correct}/${summary.total}`],
    ["Fecha exportacion", new Date().toLocaleString("es-CL")]
  ];

  const summaryRows = [
    ...metadata,
    [],
    ["Eje", "Aciertos", "Total", "Logro"],
    ...summary.axes.map((axis) => [axis.name, axis.correct, axis.total, axis.total ? axis.correct / axis.total : 0])
  ];

  const studentRows = [
    ["N", "Alumno", "Aciertos", "Total", "Logro", "Puntaje", "Omitidas", "Eje mas bajo"],
    ...state.courseStudents.map((student, index) => {
      const omitted = student.detail.filter((item) => item.status === "Sin respuesta").length;
      const weakAxis = [...student.axes].sort((a, b) => a.percent - b.percent)[0];
      return [
        index + 1,
        student.student,
        student.correct,
        student.total,
        student.percent / 100,
        student.points,
        omitted,
        weakAxis ? `${weakAxis.name} (${weakAxis.percent}%)` : ""
      ];
    })
  ];

  const responseHeader = ["N", "Alumno", ...state.key.map((_, index) => index + 1)];
  const correctRow = ["", "Pauta", ...state.key.map((item) => item.correct)];
  const axisRow = ["", "Eje", ...state.key.map((item) => item.axis)];
  const responseRows = [
    responseHeader,
    correctRow,
    axisRow,
    ...state.courseStudents.map((student, index) => [
      index + 1,
      student.student,
      ...student.detail.map((item) => item.answer || "")
    ])
  ];

  const axisRows = [
    ["Alumno", "Eje", "Aciertos", "Total", "Logro"],
    ...state.courseStudents.flatMap((student) => student.axes.map((axis) => [
      student.student,
      axis.name,
      axis.correct,
      axis.total,
      axis.total ? axis.correct / axis.total : 0
    ]))
  ];

  const detailRows = [
    ["Alumno", "Pregunta", "Respuesta", "Correcta", "Eje", "Estado"],
    ...state.courseStudents.flatMap((student) => student.detail.map((item) => [
      student.student,
      item.question,
      item.answer || "",
      item.correct,
      item.axis,
      item.status
    ]))
  ];

  appendSheet(workbook, "Resumen", summaryRows, { percentColumns: [3] });
  appendSheet(workbook, "Alumnos", studentRows, { percentColumns: [4] });
  appendSheet(workbook, "Respuestas", responseRows);
  appendSheet(workbook, "Resultados por eje", axisRows, { percentColumns: [4] });
  appendSheet(workbook, "Detalle preguntas", detailRows);

  XLSX.writeFile(workbook, `resultados-${slug(els.courseName.value || "curso")}.xlsx`);
  setImportStatus("Excel exportado con resumen, alumnos, respuestas, ejes y detalle.", "ok");
}

function appendSheet(workbook, name, rows, options = {}) {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = inferColumnWidths(rows);
  applyPercentFormats(sheet, rows, options.percentColumns || []);
  XLSX.utils.book_append_sheet(workbook, sheet, name);
}

function inferColumnWidths(rows) {
  const columnCount = Math.max(...rows.map((row) => row.length));
  return Array.from({ length: columnCount }, (_, column) => {
    const width = rows.reduce((max, row) => Math.max(max, String(row[column] ?? "").length), 8);
    return { wch: Math.min(Math.max(width + 2, 10), 42) };
  });
}

function applyPercentFormats(sheet, rows, columns) {
  rows.forEach((_, rowIndex) => {
    columns.forEach((columnIndex) => {
      const cell = sheet[XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex })];
      if (cell && typeof cell.v === "number") {
        cell.z = "0%";
      }
    });
  });
}

function exportCsvFallback() {
  const header = ["Curso", "Evaluacion", "Estudiante", "Aciertos", "Total", "Logro", "Eje", "Aciertos eje", "Total eje"];
  const rows = state.courseStudents.flatMap((student) => student.axes.map((axis) => [
    els.courseName.value.trim(),
    els.testName.value.trim(),
    student.student,
    student.correct,
    student.total,
    `${student.percent}%`,
    axis.name,
    axis.correct,
    axis.total
  ]));
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  downloadBlob(blob, `resultado-${slug(els.courseName.value || "curso")}.csv`);
}

function printAnswerSheet() {
  normalizeState();
  const title = escapeHtml(els.testName.value.trim() || "Evaluacion");
  const course = escapeHtml(els.courseName.value.trim() || "Curso");
  const options = LETTERS.slice(0, state.optionCount);
  const rows = state.key.map((_, index) => `
    <tr>
      <td>${index + 1}</td>
      ${options.map(() => `<td><span class="bubble"></span></td>`).join("")}
    </tr>
  `).join("");
  const popup = window.open("", "_blank", "width=900,height=1100");
  if (!popup) return;
  popup.document.write(`
    <!doctype html>
    <html lang="es">
      <head>
        <meta charset="utf-8">
        <title>Hoja de respuestas</title>
        <style>
          @page { size: A4; margin: 0; }
          * { box-sizing: border-box; }
          body { font-family: Arial, sans-serif; color: #111827; margin: 0; background: #e5e7eb; }
          .answer-sheet { position: relative; width: 210mm; min-height: 297mm; margin: 0 auto; padding: 22mm 18mm 16mm; background: #fff; }
          .marker { position: absolute; width: 7.7mm; height: 7.7mm; background: #000; }
          .marker.tl { top: 15mm; left: 15mm; }
          .marker.tr { top: 15mm; right: 15mm; }
          .marker.br { right: 15mm; bottom: 15mm; }
          .marker.bl { left: 15mm; bottom: 15mm; }
          header { display: grid; grid-template-columns: 1fr auto; gap: 16px; border-bottom: 2px solid #111827; padding-bottom: 10px; margin: 0 0 10px; }
          h1 { margin: 0; font-size: 22px; }
          .meta { font-size: 12px; font-weight: 700; text-align: right; }
          label { display: block; margin: 6px 0; font-size: 13px; font-weight: 700; }
          .line { display: inline-block; width: 250px; border-bottom: 1px solid #111827; height: 16px; }
          .omr-note { margin: 0 0 8px; font-size: 10px; font-weight: 700; text-align: center; text-transform: uppercase; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #111827; text-align: center; padding: 4px; }
          th { background: #eef2f7; }
          .bubble { display: inline-grid; place-items: center; width: 6.8mm; height: 6.8mm; border: 1.7px solid #111827; border-radius: 999px; font-weight: 700; }
          @media print { body { background: #fff; } .answer-sheet { margin: 0; } }
        </style>
      </head>
      <body>
        <main class="answer-sheet">
          <span class="marker tl"></span>
          <span class="marker tr"></span>
          <span class="marker br"></span>
          <span class="marker bl"></span>
          <header>
            <div>
              <h1>${title}</h1>
              <label>Estudiante <span class="line"></span></label>
              <label>Curso <span class="line"></span></label>
            </div>
            <div class="meta">
              <strong>Markual OMR</strong><br>
              <span>${course}</span><br>
              <span>${state.questionCount} preguntas</span>
            </div>
          </header>
          <p class="omr-note">Mantener visibles los cuatro cuadros negros al fotografiar</p>
          <table>
            <thead>
              <tr>
                <th>Pregunta</th>
                ${options.map((option) => `<th>${option}</th>`).join("")}
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </main>
      </body>
    </html>
  `);
  popup.document.close();
  popup.focus();
  popup.print();
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function slug(value) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function renderAxisChart(axes) {
  if (!window.Chart || !els.axisChart) return;

  const labels = axes.map((axis) => axis.name);
  const data = axes.map((axis) => axis.percent);

  if (state.axisChart) {
    state.axisChart.data.labels = labels;
    state.axisChart.data.datasets[0].data = data;
    state.axisChart.update();
    return;
  }

  state.axisChart = new Chart(els.axisChart, {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label: "Logro por eje",
        data,
        backgroundColor: "#126b6f",
        borderRadius: 6,
        maxBarThickness: 42
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => `${context.parsed.y}% de logro`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          ticks: { callback: (value) => `${value}%` }
        },
        x: {
          ticks: { maxRotation: 0, autoSkip: false }
        }
      }
    }
  });
}

function renderIcons() {
  if (window.lucide) lucide.createIcons();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

els.questionCount.addEventListener("change", () => {
  state.questionCount = clamp(Number(els.questionCount.value), 1, 80);
  els.questionCount.value = state.questionCount;
  state.lastResult = null;
  renderAll();
});

els.optionCount.addEventListener("change", () => {
  state.optionCount = clamp(Number(els.optionCount.value), 4, 5);
  state.lastResult = null;
  renderAll();
});

els.pointsPerQuestion.addEventListener("change", () => {
  state.pointsPerQuestion = clamp(Number(els.pointsPerQuestion.value), 1, 10);
  els.pointsPerQuestion.value = state.pointsPerQuestion;
  state.lastResult = null;
  renderAll();
});

els.addAxisBtn.addEventListener("click", () => {
  const name = els.axisName.value.trim();
  if (!name || state.axes.includes(name)) return;
  state.axes.push(name);
  els.axisName.value = "";
  renderAll();
});

els.fileInput.addEventListener("change", (event) => {
  addFiles(event.target.files);
  event.target.value = "";
});

els.excelInput.addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (file) importExcelFile(file);
  event.target.value = "";
});

els.courseName.addEventListener("input", () => {
  renderCourseResults();
  scheduleProjectSave();
});
els.testName.addEventListener("input", () => {
  renderCourseResults();
  scheduleProjectSave();
});

els.studentName.addEventListener("input", () => {
  const submission = activeSubmission();
  if (!submission) return;
  submission.student = els.studentName.value;
  renderSubmissions();
  renderBatchQueue();
});

els.applyBulkBtn.addEventListener("click", () => {
  const submission = activeSubmission();
  if (!submission) return;
  submission.answers = parseAnswers(els.bulkAnswers.value);
  state.lastResult = null;
  renderAll();
});

els.scanOmrBtn.addEventListener("click", scanActiveSheet);
els.processBatchBtn.addEventListener("click", processBatchSubmissions);

els.clearAnswersBtn.addEventListener("click", () => {
  const submission = activeSubmission();
  if (!submission) return;
  submission.answers = fitAnswers([]);
  state.lastResult = null;
  renderAll();
});

els.gradeBtn.addEventListener("click", () => {
  const result = gradeCurrent(true);
  upsertCourseStudent(result);
  state.activeTab = "results";
  renderAll();
  setScanStatus(`${result.student || "Alumno"} agregado al resumen del curso con ${result.correct}/${result.total}.`, "ok");
});

els.exportExcelBtn.addEventListener("click", exportExcel);
els.printReportBtn.addEventListener("click", () => {
  gradeCurrent(true);
  window.print();
});
els.printSheetBtn.addEventListener("click", printAnswerSheet);
els.saveProjectBtn.addEventListener("click", () => saveProject(true));
els.clearProjectBtn.addEventListener("click", clearSavedProject);
els.tabButtons.forEach((button) => {
  button.addEventListener("click", () => setActiveTab(button.dataset.tab));
});

restoreProject();
renderAll();
