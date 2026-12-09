// 2026-11-25 - smart-voca - 시험 화면 (출제 설정, 문제 풀이, 채점 결과) (FR-021~025)
// 2026-12-09 - 문제를 한 개씩 풀도록 변경, "시험 시작!" 버튼, 설정 입력란 가운데 정렬과 캐주얼 폰트
// 파일 위치: app/public/js/views/quiz.js

import { h, message } from '../dom.js';
import { api } from '../api.js';

const DIRECTION_LABELS = { eng2kor: '영 → 한', kor2eng: '한 → 영', mix: '섞기' };
const FORMAT_LABELS = { choice: '4지선다', short: '단답형' };

function selectField(options, value) {
  return h(
    'select',
    { class: 'casual' },
    Object.entries(options).map(([key, label]) => h('option', { value: key, selected: key === value }, label)),
  );
}

function renderSetup(main, settings) {
  const count = h('input', { type: 'number', min: 1, max: 100, value: settings.quizCount, class: 'casual', style: 'width: 110px' });
  const direction = selectField(DIRECTION_LABELS, settings.quizDirection);
  const format = selectField(FORMAT_LABELS, settings.quizFormat);
  const error = h('div');
  const start = h('button', { class: 'primary big' }, '시험 시작!');
  start.addEventListener('click', async () => {
    start.disabled = true;
    error.replaceChildren();
    try {
      const quiz = await api('POST', 'api/quiz/start', {
        count: Number(count.value),
        direction: direction.value,
        format: format.value,
      });
      renderQuestion(main, quiz, 0, []);
    } catch (err) {
      start.disabled = false;
      error.replaceChildren(message(err.message, 'error'));
    }
  });

  main.replaceChildren(
    h(
      'section',
      { class: 'panel stage' },
      h('h2', null, '시험 설정'),
      h('label', { class: 'field' }, '문제 수', count),
      h('label', { class: 'field' }, '출제 방향', direction),
      h('label', { class: 'field' }, '출제 형식', format),
      h('div', { class: 'row center' }, start),
      error,
    ),
  );
}

// 4지선다는 보기 라디오, 단답형은 입력칸을 만든다.
function answerField(question) {
  const name = `q${question.index}`;
  if (question.choices) {
    return h(
      'div',
      { class: 'choices' },
      question.choices.map((choice) => h('label', { class: 'choice' }, h('input', { type: 'radio', name, value: choice }), choice)),
    );
  }
  return h('input', { type: 'text', name, class: 'casual answer', autocomplete: 'off', 'aria-label': `${question.index + 1}번 답` });
}

function readAnswer(field, question) {
  if (question.choices) {
    const picked = field.querySelector('input:checked');
    return picked ? picked.value : '';
  }
  return field.value;
}

// 한 문제씩 보여 준다. answers에는 지금까지 푼 답이 쌓인다.
function renderQuestion(main, quiz, position, answers) {
  const question = quiz.questions[position];
  const isLast = position === quiz.total - 1;
  const field = answerField(question);
  const error = h('div');
  const next = h('button', { class: 'primary' }, isLast ? '제출' : '다음');
  next.addEventListener('click', async () => {
    const nextAnswers = [...answers, { index: question.index, answer: readAnswer(field, question) }];
    if (!isLast) {
      renderQuestion(main, quiz, position + 1, nextAnswers);
      return;
    }
    next.disabled = true;
    try {
      const result = await api('POST', `api/quiz/${quiz.quizId}/submit`, { answers: nextAnswers });
      renderResult(main, result);
    } catch (err) {
      next.disabled = false;
      error.replaceChildren(message(err.message, 'error'));
    }
  });

  // 단답형은 Enter로 다음 문제로 넘어간다
  if (field.tagName === 'INPUT') {
    field.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') next.click();
    });
  }

  main.replaceChildren(
    h(
      'section',
      { class: 'panel stage' },
      h(
        'div',
        { class: 'progress-wrap' },
        h('p', { class: 'muted' }, `${position + 1} / ${quiz.total} · ${DIRECTION_LABELS[question.direction]}`),
        h('div', { class: 'progress' }, h('span', { style: `width: ${(position / quiz.total) * 100}%` })),
      ),
      h('p', { class: 'prompt' }, question.prompt),
      field,
      h('div', { class: 'row center' }, next),
      error,
    ),
  );
}

function renderResult(main, result) {
  const rows = result.results.map((row) =>
    h(
      'tr',
      null,
      h('td', { class: 'nowrap' }, String(row.index + 1)),
      h('td', null, row.prompt),
      h('td', { class: row.correct ? 'correct nowrap' : 'wrong nowrap' }, row.correct ? 'O' : 'X'),
      h('td', { class: 'nowrap' }, row.yourAnswer || '(무응답)'),
      h('td', null, row.correctAnswer),
    ),
  );
  const again = h('button', { class: 'primary' }, '다시 풀기');
  again.addEventListener('click', () => renderQuiz(main));
  main.replaceChildren(
    h(
      'section',
      { class: 'panel' },
      h('h2', null, `점수 ${result.score} / ${result.total}`),
      h(
        'table',
        null,
        h('thead', null, h('tr', null, h('th', { class: 'nowrap' }, '번호'), h('th', null, '문제'), h('th', { class: 'nowrap' }, '정오'), h('th', { class: 'nowrap' }, '내 답'), h('th', null, '정답'))),
        h('tbody', null, rows),
      ),
      h('div', { class: 'row center' }, again),
    ),
  );
}

export async function renderQuiz(main) {
  const settings = await api('GET', 'api/settings');
  renderSetup(main, settings);
}
