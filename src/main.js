import { QUESTIONS_PER_ROUND, TOPICS } from './questions.js';
import {
  addMistake,
  clearAllMistakes,
  countMistakes,
  loadMistakes,
  removeMistake,
} from './storage.js';

const app = document.querySelector('#app');

/** @typedef {'home' | 'quiz' | 'results' | 'review'} Screen */

/** @type {{
 *  screen: Screen,
 *  topicId: string | null,
 *  mode: 'practice' | 'mistakes',
 *  queue: import('./questions.js').Question[],
 *  index: number,
 *  selected: number | null,
 *  revealed: boolean,
 *  score: number,
 *  roundMistakes: Array<import('./questions.js').Question & { chosenIndex: number }>,
 * }} */
const state = {
  screen: 'home',
  topicId: null,
  mode: 'practice',
  queue: [],
  index: 0,
  selected: null,
  revealed: false,
  score: 0,
  roundMistakes: [],
};

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRound(questions) {
  return shuffle(questions).slice(0, Math.min(QUESTIONS_PER_ROUND, questions.length));
}

function startTopic(topicId) {
  const topic = TOPICS[topicId];
  if (!topic) return;
  state.screen = 'quiz';
  state.topicId = topicId;
  state.mode = 'practice';
  state.queue = pickRound(topic.questions);
  state.index = 0;
  state.selected = null;
  state.revealed = false;
  state.score = 0;
  state.roundMistakes = [];
  render();
}

function startMistakeReview(topicId = null) {
  let mistakes = loadMistakes();
  if (topicId) {
    mistakes = mistakes.filter((item) => item.topic === topicId);
  }
  if (mistakes.length === 0) return;

  state.screen = 'quiz';
  state.topicId = topicId || mistakes[0].topic;
  state.mode = 'mistakes';
  state.queue = shuffle(mistakes).slice(0, Math.min(QUESTIONS_PER_ROUND, mistakes.length));
  state.index = 0;
  state.selected = null;
  state.revealed = false;
  state.score = 0;
  state.roundMistakes = [];
  render();
}

function goHome() {
  state.screen = 'home';
  state.topicId = null;
  state.queue = [];
  state.index = 0;
  state.selected = null;
  state.revealed = false;
  state.score = 0;
  state.roundMistakes = [];
  render();
}

function selectAnswer(optionIndex) {
  if (state.revealed) return;
  const current = state.queue[state.index];
  state.selected = optionIndex;
  state.revealed = true;

  const isCorrect = optionIndex === current.correctIndex;
  if (isCorrect) {
    state.score += 1;
    if (state.mode === 'mistakes') {
      removeMistake(current.id);
    }
  } else {
    const mistake = {
      id: current.id,
      topic: current.topic,
      prompt: current.prompt,
      options: current.options,
      correctIndex: current.correctIndex,
      explanation: current.explanation,
      chosenIndex: optionIndex,
    };
    state.roundMistakes.push(mistake);
    addMistake(mistake);
  }
  render();
}

function nextQuestion() {
  if (state.index + 1 >= state.queue.length) {
    state.screen = 'results';
  } else {
    state.index += 1;
    state.selected = null;
    state.revealed = false;
  }
  render();
}

function openReview() {
  state.screen = 'review';
  render();
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function highlightBlank(prompt) {
  return escapeHtml(prompt).replaceAll('_____', '<span class="blank">_____</span>');
}

function topicLabel(topicId) {
  return TOPICS[topicId]?.title ?? topicId;
}

function renderHome() {
  const totalMistakes = countMistakes();
  const cards = Object.values(TOPICS)
    .map((topic) => {
      const mistakeCount = countMistakes(topic.id);
      return `
        <article class="topic-card">
          <div class="topic-card__body">
            <p class="eyebrow">${escapeHtml(topic.subtitle)}</p>
            <h2>${escapeHtml(topic.title)}</h2>
            <p class="topic-card__desc">${escapeHtml(topic.description)}</p>
            <p class="meta">${topic.questions.length} soru · her tur 10 soru</p>
          </div>
          <div class="topic-card__actions">
            <button class="btn btn-primary" type="button" data-action="start-topic" data-topic="${topic.id}">
              Başla
            </button>
            ${
              mistakeCount > 0
                ? `<button class="btn btn-ghost" type="button" data-action="retry-mistakes" data-topic="${topic.id}">
                    Hataları çöz (${mistakeCount})
                  </button>`
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');

  app.innerHTML = `
    <main class="shell home">
      <header class="hero">
        <p class="brand">Prep English</p>
        <h1>Gramer Quiz</h1>
        <p class="lede">B1–B2 üniversite hazırlık için kısa turlar. Sorular İngilizce, açıklamalar Türkçe.</p>
      </header>

      <section class="topic-grid" aria-label="Konular">
        ${cards}
      </section>

      <section class="mistakes-panel">
        <div>
          <h2>Kayıtlı hatalar</h2>
          <p>${
            totalMistakes === 0
              ? 'Henüz kayıtlı hata yok. Yanlış cevaplar burada birikir.'
              : `${totalMistakes} hata local storage’da saklanıyor.`
          }</p>
        </div>
        <div class="mistakes-panel__actions">
          ${
            totalMistakes > 0
              ? `
                <button class="btn btn-secondary" type="button" data-action="retry-mistakes">
                  Tüm hataları çöz
                </button>
                <button class="btn btn-ghost" type="button" data-action="clear-mistakes">
                  Hataları temizle
                </button>
              `
              : ''
          }
        </div>
      </section>
    </main>
  `;
}

function renderQuiz() {
  const current = state.queue[state.index];
  const progress = ((state.index + (state.revealed ? 1 : 0)) / state.queue.length) * 100;
  const topic = TOPICS[state.topicId] ?? { title: 'Hata tekrarı' };
  const modeLabel = state.mode === 'mistakes' ? 'Hata tekrarı' : topic.title;

  const options = current.options
    .map((option, index) => {
      let className = 'option';
      if (state.revealed) {
        if (index === current.correctIndex) className += ' is-correct';
        else if (index === state.selected) className += ' is-wrong';
        else className += ' is-dimmed';
      }
      return `
        <button
          class="${className}"
          type="button"
          data-action="select-option"
          data-index="${index}"
          ${state.revealed ? 'disabled' : ''}
        >
          <span class="option__key">${String.fromCharCode(65 + index)}</span>
          <span class="option__text">${escapeHtml(option)}</span>
        </button>
      `;
    })
    .join('');

  const feedback = state.revealed
    ? `
      <div class="feedback ${state.selected === current.correctIndex ? 'is-ok' : 'is-bad'}" role="status">
        <p class="feedback__title">
          ${state.selected === current.correctIndex ? 'Doğru!' : 'Yanlış'}
        </p>
        <p class="feedback__text">${escapeHtml(current.explanation)}</p>
        <button class="btn btn-primary" type="button" data-action="next">
          ${state.index + 1 >= state.queue.length ? 'Sonuçları gör' : 'Sonraki soru'}
        </button>
      </div>
    `
    : '';

  app.innerHTML = `
    <main class="shell quiz">
      <header class="quiz-top">
        <button class="btn btn-ghost btn-compact" type="button" data-action="home">← Ana sayfa</button>
        <div class="quiz-top__meta">
          <p class="eyebrow">${escapeHtml(modeLabel)}</p>
          <p class="progress-label">Soru ${state.index + 1} / ${state.queue.length}</p>
        </div>
      </header>

      <div class="progress" aria-hidden="true">
        <div class="progress__bar" style="width: ${progress}%"></div>
      </div>

      <section class="question-card">
        <p class="question-prompt">${highlightBlank(current.prompt)}</p>
        <div class="options" role="group" aria-label="Şıklar">
          ${options}
        </div>
        ${feedback}
      </section>
    </main>
  `;
}

function renderResults() {
  const total = state.queue.length;
  const percent = Math.round((state.score / total) * 100);
  const topicTitle = state.mode === 'mistakes' ? 'Hata tekrarı' : topicLabel(state.topicId);

  app.innerHTML = `
    <main class="shell results">
      <header class="results-hero">
        <p class="eyebrow">${escapeHtml(topicTitle)}</p>
        <h1>Tur bitti</h1>
        <p class="score-line"><span class="score-number">${state.score}</span> / ${total}</p>
        <p class="lede">Başarı oranın: %${percent}</p>
      </header>

      <div class="results-actions">
        ${
          state.roundMistakes.length > 0
            ? `<button class="btn btn-primary" type="button" data-action="open-review">
                Hatalarımı gözden geçir (${state.roundMistakes.length})
              </button>`
            : `<p class="ok-note">Bu turda hata yok — harika iş!</p>`
        }
        ${
          state.topicId && state.mode === 'practice'
            ? `<button class="btn btn-secondary" type="button" data-action="start-topic" data-topic="${state.topicId}">
                Aynı konuda yeni tur
              </button>`
            : ''
        }
        <button class="btn btn-ghost" type="button" data-action="home">Ana sayfaya dön</button>
      </div>
    </main>
  `;
}

function renderReview() {
  const items = state.roundMistakes
    .map((item, index) => {
      return `
        <article class="review-item">
          <p class="review-item__index">Hata ${index + 1}</p>
          <p class="question-prompt">${highlightBlank(item.prompt)}</p>
          <p class="review-line"><span>Senin cevabın:</span> ${escapeHtml(item.options[item.chosenIndex])}</p>
          <p class="review-line is-correct"><span>Doğru cevap:</span> ${escapeHtml(item.options[item.correctIndex])}</p>
          <p class="review-explain">${escapeHtml(item.explanation)}</p>
        </article>
      `;
    })
    .join('');

  app.innerHTML = `
    <main class="shell review">
      <header class="review-top">
        <button class="btn btn-ghost btn-compact" type="button" data-action="back-results">← Sonuçlar</button>
        <h1>Hatalarımı gözden geçir</h1>
        <p class="lede">Bu turdaki yanlışlar local storage’a da kaydedildi; ana sayfadan tekrar çözebilirsin.</p>
      </header>
      <div class="review-list">
        ${items || '<p>Gözden geçirilecek hata yok.</p>'}
      </div>
      <div class="results-actions">
        <button class="btn btn-primary" type="button" data-action="home">Ana sayfa</button>
      </div>
    </main>
  `;
}

function render() {
  if (state.screen === 'home') renderHome();
  else if (state.screen === 'quiz') renderQuiz();
  else if (state.screen === 'results') renderResults();
  else renderReview();
}

app.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;

  const action = target.getAttribute('data-action');
  const topic = target.getAttribute('data-topic');

  switch (action) {
    case 'start-topic':
      startTopic(topic);
      break;
    case 'retry-mistakes':
      startMistakeReview(topic || null);
      break;
    case 'clear-mistakes':
      if (window.confirm('Kayıtlı tüm hatalar silinsin mi?')) {
        clearAllMistakes();
        render();
      }
      break;
    case 'select-option':
      selectAnswer(Number(target.getAttribute('data-index')));
      break;
    case 'next':
      nextQuestion();
      break;
    case 'open-review':
      openReview();
      break;
    case 'back-results':
      state.screen = 'results';
      render();
      break;
    case 'home':
      goHome();
      break;
    default:
      break;
  }
});

render();
