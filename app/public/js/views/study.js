// 2026-11-25 - smart-voca - 암기 화면 (오늘 단어를 한 개씩 카드로, 뜻 보기, 완료 기록) (FR-011~014)
// 2026-12-09 - 한 단어씩 진행하도록 변경, "암기 시작!" 버튼으로 시작
// 파일 위치: app/public/js/views/study.js

import { h, message } from '../dom.js';
import { api } from '../api.js';

export async function renderStudy(main) {
  const today = await api('GET', 'api/study/today');
  if (today.finished) {
    const text =
      today.totalDays === 0
        ? '등록된 단어가 없습니다. 단어 탭에서 CSV를 가져오세요.'
        : '모든 일차를 끝냈습니다. 설정에서 하루 학습량을 바꾸면 진도를 다시 계산합니다.';
    main.replaceChildren(h('section', { class: 'panel stage' }, h('h2', null, '암기'), message(text)));
    return;
  }
  renderIntro(main, today);
}

function renderIntro(main, today) {
  const newCount = today.items.filter((item) => !item.isReview).length;
  const reviewCount = today.items.length - newCount;
  const start = h('button', { class: 'primary big', onclick: () => renderCard(main, today, 0) }, '암기 시작!');
  main.replaceChildren(
    h(
      'section',
      { class: 'panel stage' },
      h('h2', null, `${today.day}일차 (전체 ${today.totalDays}일)`),
      h('p', { class: 'muted' }, `새 단어 ${newCount}개 · 복습 ${reviewCount}개`),
      h('p', null, '단어를 한 개씩 보며 뜻을 확인합니다.'),
      h('div', { class: 'row center' }, start),
    ),
  );
}

function renderCard(main, today, index) {
  const item = today.items[index];
  const total = today.items.length;
  const isLast = index === total - 1;

  const meaning = h('p', { class: 'meaning', 'data-hidden': '' }, item.meaning);
  const toggle = h('button', null, '뜻 보기');
  toggle.addEventListener('click', () => {
    const hidden = meaning.hasAttribute('data-hidden');
    if (hidden) meaning.removeAttribute('data-hidden');
    else meaning.setAttribute('data-hidden', '');
    toggle.textContent = hidden ? '뜻 가리기' : '뜻 보기';
  });

  const next = h('button', { class: 'primary' }, isLast ? '암기 완료' : '다음');
  next.addEventListener('click', () => {
    if (isLast) complete(main, today, next);
    else renderCard(main, today, index + 1);
  });

  main.replaceChildren(
    h(
      'section',
      { class: 'panel stage' },
      h(
        'div',
        { class: 'progress-wrap' },
        h('p', { class: 'muted' }, `${index + 1} / ${total}`, item.isReview ? h('span', { class: 'badge' }, '복습') : null),
        h('div', { class: 'progress' }, h('span', { style: `width: ${(index / total) * 100}%` })),
      ),
      h('p', { class: 'word' }, item.word),
      meaning,
      h('div', { class: 'row center' }, toggle, next),
    ),
  );
}

async function complete(main, today, button) {
  button.disabled = true;
  try {
    const result = await api('POST', 'api/study/complete', {
      day: today.day,
      wordIds: today.items.map((item) => item.id),
    });
    main.replaceChildren(
      h('section', { class: 'panel stage' }, h('p', { class: 'big-text' }, '오늘 암기 완료!'), message(`${result.day}일차를 기록했습니다.`, 'ok')),
    );
  } catch (error) {
    button.disabled = false;
    main.append(message(error.message, 'error'));
  }
}
