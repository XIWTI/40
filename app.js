"use strict";

(() => {
  const storageKey = "squares-training-v1";
  const modeInfo = {
    smart: { title: "Умная тренировка", icon: "↻", color: "violet", description: "Больше заданий на ошибки и медленные ответы." },
    diagnostic: { title: "Диагностика", icon: "◎", color: "blue", description: "Проверь каждое число диапазона в случайном порядке." },
    errors: { title: "Работа над ошибками", icon: "!", color: "amber", description: "Повтори трудные примеры до уверенного ответа." },
    cards: { title: "Карточки", icon: "▣", color: "pink", description: "Вспомни квадрат и переверни карточку для проверки." },
    reverse: { title: "Обратная тренировка", icon: "√", color: "teal", description: "Найди число по его квадрату." },
    speed: { title: "Тренировка на скорость", icon: "ϟ", color: "amber", description: "Дай как можно больше правильных ответов за 60 секунд." },
    exam: { title: "Самостоятельная работа", icon: "✓", color: "blue", description: "Реши примеры без подсказок и узнай результат в конце." },
    reference: { title: "Таблица квадратов", icon: "≡", color: "teal", description: "Все квадраты от 1 до 40 и приёмы быстрого счёта." }
  };
  const statusText = { new: "Ещё не проверено", weak: "Не знаю", learning: "Сомневаюсь", known: "Хорошо знаю" };
  const locations = { home: "Тренировки", progress: "Прогресс", reference: "Таблица квадратов" };
  const view = document.querySelector("#view");
  const range = document.querySelector("#range");
  const theme = document.querySelector("#theme");
  let storageAvailable = true;
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey) || "null");
  } catch {
    storageAvailable = false;
  }
  const data = saved?.data ?? Squares.blank();
  const prefersDark = matchMedia("(prefers-color-scheme: dark)").matches;
  let appearance = saved?.theme ?? (prefersDark ? "dark" : "light");
  const validRanges = ["all", "1", "11", "21", "31"];
  range.value = validRanges.includes(saved?.range) ? saved.range : "all";
  let activity = null;
  let detailNumber = null;
  let page = "home";

  const numberFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
  const percent = (part, total) => total ? `${Math.round(100 * part / total)}%` : "—";
  const seconds = ms => `${numberFormat.format(ms / 1000)} с`;
  const scopeText = scope => `${scope[0]}–${scope.at(-1)}`;
  const formula = (number, direction = "square") =>
    direction === "square" ? `${number}²` : `√${number ** 2}`;

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ data, range: range.value, theme: appearance }));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
    const storageStatus = document.querySelector("#storage-status");
    storageStatus.toggleAttribute("data-unavailable", !storageAvailable);
    storageStatus.textContent = storageAvailable
      ? "Прогресс сохраняется здесь" : "Хранилище недоступно";
  }

  function applyTheme() {
    document.documentElement.dataset.theme = appearance;
    document.querySelector('meta[name="theme-color"]').content = appearance === "dark" ? "#15141e" : "#f6f5fb";
    theme.innerHTML = appearance === "dark" ? '<span aria-hidden="true">☼</span> Светлая тема' : '<span aria-hidden="true">☾</span> Тёмная тема';
  }

  function action(label, name, className = "secondary", attributes = "") {
    return `<button class="button ${className}" type="button" data-action="${name}" ${attributes}>${label}</button>`;
  }

  function heading(title, description) {
    return `<header class="page-heading"><h1>${title}</h1><p>${description}</p></header>`;
  }

  function metricCards(stats, size) {
    const metrics = [
      ["Правильные ответы", percent(stats.correct, stats.attempts), stats.attempts ? `${stats.correct} из ${stats.attempts} ответов` : "После первой тренировки", "✓", "teal"],
      ["Среднее время", stats.attempts ? seconds(stats.ms / stats.attempts) : "—", "На один ответ", "◷", "blue"],
      ["Выучено квадратов", `${stats.learned}<small> / ${size}</small>`, `Проверено ${stats.checked} из ${size}`, "◇", "violet"]
    ];
    return `<div class="metrics">${metrics.map(([label, value, caption, icon, color]) => `
      <article class="metric panel"><div class="metric-title"><span class="mini-icon ${color}" aria-hidden="true">${icon}</span>${label}</div>
      <div class="metric-value">${value}</div><span class="metric-caption">${caption}</span></article>`).join("")}</div>`;
  }

  function renderHome() {
    const scope = Squares.numbers(range.value);
    const stats = Squares.statistics(data, scope);
    view.innerHTML = `
      <section class="hero">
        <div class="hero-content">
          <h1>Квадраты<br>чисел</h1>
          <p>Запоминай квадраты от 1 до 40 и сокращай время на каждый ответ.</p>
          ${action('Начать тренировку <span aria-hidden="true">→</span>', "smart", "hero-button")}
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="art-grid"></div><span class="art-orbit orbit-outer"></span><span class="art-orbit orbit-inner"></span>
          <span class="art-tile tile-small">12²</span><span class="art-tile tile-main">17<sup>2</sup></span>
          <span class="art-tile tile-answer">289</span><span class="art-plus">+</span><span class="art-spark">✦</span>
        </div>
      </section>
      <section class="section" aria-labelledby="home-progress">
        <div class="section-head"><h2 id="home-progress">Твой прогресс</h2><a class="text-link" href="#progress">Подробнее <span aria-hidden="true">→</span></a></div>
        ${metricCards(stats, scope.length)}
      </section>
      <section class="section" aria-labelledby="training-modes">
        <div class="section-head"><h2 id="training-modes">Режимы тренировки</h2><span class="section-range">Числа ${scopeText(scope)}</span></div>
        <div class="mode-grid">
          ${Object.entries(modeInfo).map(([key, mode]) => `
            <button type="button" class="mode-card panel" data-action="${key}">
              <span class="mode-top"><span class="mode-icon ${mode.color}" aria-hidden="true">${mode.icon}</span><span class="mode-arrow" aria-hidden="true">↗</span></span>
              <strong>${mode.title}</strong><span class="mode-description">${mode.description}</span>
            </button>`).join("")}
        </div>
      </section>`;
  }

  function renderProgress() {
    const scope = Squares.numbers(range.value);
    const stats = Squares.statistics(data, scope);
    const coverage = Math.round(100 * stats.checked / scope.length);
    const reverse = scope.map(number => data.root[number]).filter(Boolean).reduce((sum, record) => ({
      attempts: sum.attempts + record.attempts,
      correct: sum.correct + record.correct,
      ms: sum.ms + record.totalMs
    }), { attempts: 0, correct: 0, ms: 0 });
    view.innerHTML = `
      ${heading("Твой прогресс", `Результаты прямых заданий на квадрат для диапазона ${scopeText(scope)}.`)}
      ${metricCards(stats, scope.length)}
      <div class="progress-layout section">
        <section class="panel content-panel" aria-labelledby="number-progress">
          <div class="section-head"><h2 id="number-progress">Прогресс по числам</h2><span class="section-range">1–40</span></div>
          <div class="progress-grid">${Squares.all.map(number => {
            const state = Squares.status(data.square[number]);
            return `<button type="button" data-action="detail" data-number="${number}" class="number-cell ${state}" aria-label="${number}². ${statusText[state]}" aria-pressed="${number === detailNumber}">${number}</button>`;
          }).join("")}</div>
          <div class="legend">${Object.entries(statusText).map(([state, label]) => `<span><i class="status-dot ${state}"></i>${label}</span>`).join("")}</div>
          <div id="number-detail" class="number-detail" aria-live="polite">${detailMarkup()}</div>
          <p class="muted fine mastery-note">Для зелёной отметки нужны как минимум три верных ответа подряд за 5 секунд или быстрее, с повторением через несколько заданий или позже.</p>
        </section>
        <div class="progress-aside">
          <section class="panel content-panel">
            <h2>Готовность к работе</h2>
            <p class="readiness ${stats.ready ? "is-ready" : ""}">${stats.ready ? "Можно писать" : stats.checked ? "Нужно закрепить" : "Пока нет данных"}</p>
            <div class="bar" role="progressbar" aria-label="Доля проверенных чисел" aria-valuenow="${coverage}"><span style="width:${coverage}%"></span></div>
            <ul class="readiness-list">
              <li>Проверено <b>${stats.checked} из ${scope.length}</b></li>
              <li>Выучено <b>${stats.learned} из ${scope.length}</b></li>
              <li>Последние ответы <b>${stats.recentCorrect} из ${stats.recentCount}</b></li>
            </ul>
            <p class="muted fine">Критерии готовности: проверены все числа, выучено не менее 90%, верны не менее 90% последних ответов (до 40).</p>
          </section>
          <section class="panel content-panel">
            <h2>Самые сложные</h2>
            ${stats.hardest.length ? `<div class="hardest-list">${stats.hardest.map(number => {
              const record = data.square[number];
              return `<button type="button" class="hardest-row" data-action="detail" data-number="${number}"><b>${number}²</b><span>Ошибки: ${record.errors} · ${seconds(record.totalMs / record.attempts)}</span><span aria-hidden="true">→</span></button>`;
            }).join("")}</div>${action("Работа над ошибками", "errors")}` :
              '<p class="muted">Здесь появятся квадраты, в которых были ошибки или требовалось больше времени.</p>'}
          </section>
          ${reverse.attempts ? `<section class="panel content-panel">
            <h2>Обратная тренировка</h2>
            <p class="muted">Верно ${reverse.correct} из ${reverse.attempts} (${percent(reverse.correct, reverse.attempts)}). Среднее время — ${seconds(reverse.ms / reverse.attempts)}.</p>
          </section>` : ""}
        </div>
      </div>`;
  }

  function detailMarkup() {
    if (!detailNumber) return '<p class="muted">Выбери число, чтобы увидеть его статистику.</p>';
    const record = data.square[detailNumber];
    const root = data.root[detailNumber];
    return `<div><strong>${detailNumber}²</strong> <span class="muted">${statusText[Squares.status(record)]}</span>
      <p class="muted fine">${record ? `Верно ${record.correct} из ${record.attempts} · среднее время ${seconds(record.totalMs / record.attempts)}` : "Ответов на квадрат пока нет."}
      ${root ? `<br>В обратной тренировке верно ${root.correct} из ${root.attempts}.` : ""}</p></div>
      ${action("Открыть карточку", "open-card", "secondary", `data-number="${detailNumber}"`)}`;
  }

  function renderReference() {
    const methods = [
      ["Разложи число на десяток и остаток", "(a + b)² = a² + 2ab + b²", "23² = 400 + 120 + 9 = 529"],
      ["Отними недостающее до круглого числа", "(a − b)² = a² − 2ab + b²", "39² = 1600 − 80 + 1 = 1521"],
      ["Прибавь нечётное число к известному квадрату", "n² = (n − 1)² + 2n − 1", "26² = 625 + 51 = 676"],
      ["Число заканчивается на 5", "(10a + 5)² = 100a(a + 1) + 25", "35² = 100 × 3 × 4 + 25 = 1225"]
    ];
    view.innerHTML = `
      ${heading("Таблица квадратов", "Найди нужный квадрат или потренируй приёмы устного счёта.")}
      <section class="panel content-panel">
        <div class="section-head"><h2>Квадраты от 1 до 40</h2><span class="section-range">n → n²</span></div>
        <div class="reference-grid">${[1, 11, 21, 31].map(start => `<table>
          <caption>${start}–${start + 9}</caption><thead><tr><th scope="col">Число</th><th scope="col">Квадрат</th></tr></thead>
          <tbody>${Squares.numbers(start).map(number => `<tr><th scope="row">${number}</th><td>${number ** 2}</td></tr>`).join("")}</tbody>
        </table>`).join("")}</div>
      </section>
      <section class="section">
        <div class="section-head"><h2>Как быстро вычислить квадрат</h2></div>
        <div class="methods-grid">${methods.map(([title, rule, sample]) => `<article class="panel content-panel"><h3>${title}</h3><p class="method-rule">${rule}</p><p class="muted">${sample}</p></article>`).join("")}</div>
      </section>`;
  }

  function setNavigation(locationName) {
    document.querySelector("#location").textContent = locationName;
    document.querySelectorAll("[data-nav]").forEach(link => {
      if (link.dataset.nav === page) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function showPage() {
    if (activity?.type === "quiz" && activity.quiz.results.length && !activity.finished) updateBest(activity);
    clearInterval(activity?.timer);
    activity = null;
    const route = location.hash.slice(1);
    page = Object.hasOwn(locations, route) ? route : "home";
    range.disabled = false;
    setNavigation(locations[page]);
    if (page === "progress") renderProgress();
    else if (page === "reference") renderReference();
    else renderHome();
    window.scrollTo(0, 0);
  }

  function go(destination) {
    if (location.hash === `#${destination}`) showPage();
    else location.hash = destination;
  }

  function openActivity(mode, scope, extra) {
    clearInterval(activity?.timer);
    activity = { mode, scope, ...extra };
    range.disabled = true;
    setNavigation(modeInfo[mode].title);
    window.scrollTo(0, 0);
  }

  function start(mode) {
    if (mode === "reference") {
      go("reference");
      return;
    }
    if (mode === "cards") {
      openCards();
      return;
    }
    const scope = Squares.numbers(range.value);
    const quiz = Squares.createSession(mode, scope, data);
    if (mode === "speed" || (mode === "errors" && !quiz.remainingTargets)) {
      openActivity(mode, scope, { type: "intro", quiz });
      renderIntro();
      return;
    }
    beginQuiz(mode, scope, quiz);
  }

  function renderIntro() {
    const { mode, scope } = activity;
    const speed = mode === "speed";
    const best = data.best[scopeText(scope)];
    view.innerHTML = `
      ${heading(modeInfo[mode].title, `Диапазон ${scopeText(scope)}`)}
      <section class="panel centered activity-panel">
        <span class="mode-icon large ${modeInfo[mode].color}" aria-hidden="true">${modeInfo[mode].icon}</span>
        <h2>${speed ? "60 секунд на ответы" : "Пока нечего повторять"}</h2>
        <p class="muted">${speed ? "Таймер запустится по кнопке. После верного ответа сразу появится новый пример." : "Здесь появятся числа с ошибками и медленными ответами. Начни с диагностики выбранного диапазона."}</p>
        ${speed && best !== undefined ? `<p><b>Рекорд этого диапазона: ${best}</b></p>` : ""}
        <div class="button-row">${action("К тренировкам", "home")} ${speed
          ? action("Запустить таймер", "begin-speed", "primary")
          : action("Пройти диагностику", "diagnostic", "primary")}</div>
      </section>`;
  }

  function beginQuiz(mode, scope, quiz) {
    openActivity(mode, scope, {
      type: "quiz", quiz, feedback: null, finished: false,
      deadline: mode === "speed" ? performance.now() + 60000 : null
    });
    showQuestion();
    if (mode === "speed") activity.timer = setInterval(updateClock, 100);
  }

  function showQuestion() {
    const session = activity;
    const number = session.quiz.next();
    if (number === null) {
      finishQuiz();
      return;
    }
    session.number = number;
    session.feedback = null;
    renderQuiz();
    session.questionAt = performance.now();
  }

  function renderQuiz() {
    const { mode, quiz, number, feedback, scope } = activity;
    const test = mode === "exam";
    const speed = mode === "speed";
    const done = quiz.results.length;
    const goal = mode === "diagnostic" || test ? scope.length : quiz.baseLimit;
    const total = mode === "errors" || speed ? 0 : goal;
    const current = feedback ? done : done + 1;
    const meter = total ? Math.min(100, Math.round(done / total * 100)) : 0;
    const position = speed ? `Верных ответов: ${quiz.results.filter(result => result.correct).length}` :
      mode === "errors" ? `Осталось закрепить: ${quiz.remainingTargets}` :
      current > goal ? "Дополнительное повторение" : `Задание ${current} из ${goal}`;
    view.innerHTML = `
      ${heading(modeInfo[mode].title, `Диапазон ${scopeText(scope)}`)}
      <section class="panel activity-panel quiz-panel">
        <div class="quiz-top"><span>${position}</span>${speed ? '<time id="clock" class="clock"></time>' : ""}${action("Завершить", "finish", "quiet")}</div>
        ${total ? `<div class="bar" role="progressbar" aria-label="Выполнено заданий" aria-valuenow="${meter}"><span style="width:${meter}%"></span></div>` : ""}
        <div class="quiz-body">
          <div class="equation" id="equation">${formula(number, quiz.direction)} <span>=</span> ?</div>
          ${feedback ? `
            <div class="feedback ${feedback.correct ? "correct" : "incorrect"}" role="status">${feedback.correct
              ? `Верно · ${seconds(feedback.ms)}`
              : `Правильный ответ — <b>${feedback.expected}</b>${feedback.value === null ? "" : `<span>Твой ответ — ${feedback.value}</span>`}`}</div>
            ${action("Дальше →", "next-question", "primary")}
            <p class="keyboard-hint">Нажми <kbd>Enter</kbd>, чтобы продолжить</p>`
            : `<form id="answer-form" autocomplete="off">
              <label class="sr-only" for="answer">Ответ на ${formula(number, quiz.direction)}</label>
              <input id="answer" name="answer" type="text" inputmode="numeric" pattern="[0-9]{1,6}" maxlength="6" required placeholder="Твой ответ">
              <button type="submit" class="button primary">Ответить <span aria-hidden="true">→</span></button>
            </form>
            <div class="quiz-help">
              <p class="keyboard-hint">Нажми <kbd>Enter</kbd>, чтобы ответить</p>
              ${action(test ? "Пропустить" : "Не помню", "skip", "quiet")}
            </div>`}
        </div>
      </section>`;
    if (speed) updateClock();
    document.querySelector(feedback ? '[data-action="next-question"]' : "#answer")?.focus({ preventScroll: true });
  }

  function updateClock() {
    if (activity?.deadline === null || activity?.type !== "quiz" || activity.finished) return;
    const remaining = Math.max(0, Math.ceil((activity.deadline - performance.now()) / 1000));
    const clock = document.querySelector("#clock");
    if (clock) {
      clock.textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
      clock.classList.toggle("urgent", remaining <= 10);
    }
    if (!remaining) finishQuiz(true);
  }

  function submitAnswer(value) {
    if (activity?.type !== "quiz" || activity.finished || activity.feedback) return;
    const now = performance.now();
    if (activity.deadline !== null && now >= activity.deadline) {
      finishQuiz(true);
      return;
    }
    const result = activity.quiz.answer(value, Math.max(0, Math.round(now - activity.questionAt)));
    if (!result) return;
    persist();
    if (activity.mode === "exam" || (activity.mode === "speed" && result.correct)) showQuestion();
    else {
      activity.feedback = result;
      renderQuiz();
    }
  }

  function updateBest(session) {
    if (session.mode !== "speed" || performance.now() < session.deadline) return;
    const key = scopeText(session.scope);
    const score = session.quiz.results.filter(result => result.correct).length;
    data.best[key] = Math.max(data.best[key] ?? 0, score);
    persist();
  }

  function finishQuiz(timedOut = false, early = false) {
    if (activity?.type !== "quiz" || activity.finished) return;
    clearInterval(activity.timer);
    activity.finished = true;
    updateBest(activity);
    range.disabled = false;
    const { mode, quiz, scope } = activity;
    const { results, direction } = quiz;
    const correct = results.filter(result => result.correct).length;
    const misses = results.filter(result => !result.correct);
    const slow = results.filter(result => result.correct && result.ms > Squares.fastMs);
    const ms = results.reduce((sum, result) => sum + result.ms, 0);
    const focus = [...misses, ...slow];
    const description = timedOut ? "60 секунд истекли." : early ? "Результаты выполненных заданий." :
      mode === "errors" ? "Все выбранные трудные квадраты закреплены." : "Тренировка завершена.";
    view.innerHTML = `
      ${heading(modeInfo[mode].title, `Диапазон ${scopeText(scope)}`)}
      <section class="panel content-panel results-panel">
        <div class="section-head"><h2>Результаты</h2><span class="section-range">${description}</span></div>
        <div class="result-metrics">
          <div><strong>${correct} / ${results.length}</strong><span>Ответов верно</span></div>
          <div><strong>${percent(correct, results.length)}</strong><span>Точность</span></div>
          <div><strong>${results.length ? seconds(ms / results.length) : "—"}</strong><span>Среднее время</span></div>
        </div>
        ${timedOut ? `<p class="muted">Рекорд для диапазона ${scopeText(scope)}: ${data.best[scopeText(scope)]}.</p>` : ""}
        ${focus.length ? `<div class="review-results"><h3>Что повторить</h3><div class="review-list">${focus.map(result => `
          <div><b>${formula(result.number, direction)} = ${result.expected}</b><span>${result.correct
            ? `Долгий ответ · ${seconds(result.ms)}`
            : result.value === null ? "Пропущено" : `Твой ответ — ${result.value}`}</span></div>`).join("")}</div></div>` : ""}
        <div class="button-row results-actions">${action("К тренировкам", "home")}${action("Повторить режим", mode)}
          ${misses.length && direction === "square" && mode !== "errors" ? action("Работа над ошибками", "errors", "primary") : ""}</div>
      </section>`;
    view.querySelector("h1").setAttribute("tabindex", "-1");
    view.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function openCards(number) {
    const selected = Squares.numbers(range.value);
    const scope = number && !selected.includes(number) ? Squares.numbers(Math.floor((number - 1) / 10) * 10 + 1) : selected;
    const deck = Squares.shuffled(scope);
    if (number) deck.unshift(...deck.splice(deck.indexOf(number), 1));
    openActivity("cards", scope, { type: "cards", deck, index: 0, flipped: false });
    renderCards("flip");
  }

  function renderCards(focusAction) {
    const { scope, deck, index, flipped } = activity;
    const number = deck[index];
    view.innerHTML = `
      ${heading("Карточки", `Диапазон ${scopeText(scope)}`)}
      <section class="panel activity-panel cards-panel">
        <div class="quiz-top"><span>Карточка ${index + 1} из ${deck.length}</span>${action("Перемешать", "shuffle", "quiet")}</div>
        <button type="button" class="flashcard" data-action="flip" aria-label="${flipped ? "Показать число" : "Показать квадрат"}">
          <span>${flipped ? `${number}² =` : "Вспомни квадрат"}</span><strong>${flipped ? number ** 2 : number}</strong>
          <small>${flipped ? "Показать число" : "Перевернуть карточку"} ↻</small>
        </button>
        <div class="card-controls">${action("← Назад", "previous-card")}${action("Следующая →", "next-card", "primary")}</div>
        <p class="keyboard-hint">Клавиша <kbd>Enter</kbd> переворачивает карточку, <kbd>←</kbd> и <kbd>→</kbd> листают.</p>
      </section>`;
    if (focusAction) view.querySelector(`[data-action="${focusAction}"]`)?.focus({ preventScroll: true });
  }

  function moveCard(step, focusAction) {
    activity.index = (activity.index + step + activity.deck.length) % activity.deck.length;
    activity.flipped = false;
    renderCards(focusAction);
  }

  view.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const name = button.dataset.action;
    if (Object.hasOwn(modeInfo, name)) start(name);
    else if (name === "home") go("home");
    else if (name === "begin-speed") beginQuiz("speed", activity.scope, activity.quiz);
    else if (name === "finish") finishQuiz(false, true);
    else if (name === "skip") submitAnswer(null);
    else if (name === "next-question") showQuestion();
    else if (name === "open-card") openCards(Number(button.dataset.number));
    else if (name === "detail") {
      detailNumber = Number(button.dataset.number);
      document.querySelector("#number-detail").innerHTML = detailMarkup();
      view.querySelectorAll(".number-cell").forEach(cell => cell.setAttribute("aria-pressed", Number(cell.dataset.number) === detailNumber));
      if (button.classList.contains("hardest-row")) {
        view.querySelector(`.number-cell[data-number="${detailNumber}"]`).focus();
      }
    } else if (name === "flip") {
      activity.flipped = !activity.flipped;
      renderCards("flip");
    } else if (name === "previous-card") moveCard(-1, name);
    else if (name === "next-card") moveCard(1, name);
    else if (name === "shuffle") {
      activity.deck = Squares.shuffled(activity.scope);
      activity.index = 0;
      activity.flipped = false;
      renderCards("shuffle");
    }
  });

  view.addEventListener("submit", event => {
    if (event.target.id !== "answer-form") return;
    event.preventDefault();
    const value = new FormData(event.target).get("answer");
    if (/^[0-9]{1,6}$/.test(value)) submitAnswer(Number(value));
  });

  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (activity?.type === "cards" && (view.contains(event.target) || event.target === document.body)) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        moveCard(event.key === "ArrowLeft" ? -1 : 1, "flip");
      } else if (event.key === "Enter" && (event.target === document.body || event.target.matches("main, #view"))) {
        event.preventDefault();
        view.querySelector('[data-action="flip"]').click();
      }
    }
  });

  range.addEventListener("change", () => {
    persist();
    showPage();
  });
  theme.addEventListener("click", () => {
    appearance = appearance === "light" ? "dark" : "light";
    applyTheme();
    persist();
  });
  document.querySelector(".sidebar").addEventListener("click", event => {
    const link = event.target.closest("a");
    if (link && link.hash === location.hash) showPage();
  });
  window.addEventListener("hashchange", showPage);
  applyTheme();
  persist();
  showPage();
})();
