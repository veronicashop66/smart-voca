// 2026-11-25 - smart-voca - 화면 진입점 (탭 이동, 사용자 표시)
// 2026-12-09 - 시작 화면을 로그인으로 바꾸고, 설정은 우상단 버튼, 탭은 책갈피 스타일 (FR-041, FR-061)
// 파일 위치: app/public/js/app.js

import { h } from './dom.js';
import { api } from './api.js';
import { renderStudy } from './views/study.js';
import { renderQuiz } from './views/quiz.js';
import { renderWords } from './views/words.js';
import { renderStats } from './views/stats.js';
import { renderUsers } from './views/users.js';
import { renderSettings } from './views/settings.js';
import { renderAuth } from './views/auth.js';
import { createMascot } from './mascot.js';

// 상단 책갈피 탭. english는 탭 뒤에 희미하게 보이는 영어 뜻이다.
const TABS = [
  { key: 'study', label: '암기', english: 'Memorize', render: renderStudy },
  { key: 'quiz', label: '시험', english: 'Test', render: renderQuiz },
  { key: 'words', label: '단어', english: 'Words', render: renderWords },
  { key: 'stats', label: '통계', english: 'Stats', render: renderStats },
  { key: 'users', label: '다른 사용자', english: 'Others', render: renderUsers },
];

// 탭이 아닌 화면: 설정(우상단 버튼), 로그인·회원가입(시작 화면)
const VIEWS = Object.fromEntries([...TABS.map((tab) => [tab.key, tab.render]), ['settings', renderSettings], ['auth', renderAuth]]);

// guestAllowed: 시작 화면에서 "게스트로 둘러보기"를 눌렀는지. 서버는 방문 때마다 게스트 세션을 만든다.
const state = { user: null, guestAllowed: false };

function isInApp() {
  return !state.user.isGuest || state.guestAllowed;
}

function currentView() {
  if (!isInApp()) return 'auth';
  const key = location.hash.slice(1);
  return VIEWS[key] && key !== 'auth' ? key : 'study';
}

// 같은 해시로 이동하면 hashchange가 일어나지 않으므로 직접 다시 그린다.
function goTo(key) {
  if (location.hash === `#${key}`) route();
  else location.hash = key;
}

// 탭 요소는 한 번만 만들고 클래스만 바꾼다. 그래야 색이 부드럽게 전환된다.
const tabLinks = TABS.map((tab) =>
  h(
    'a',
    {
      href: `#${tab.key}`,
      class: 'tab',
      onclick: (event) => {
        if (location.hash === `#${tab.key}`) {
          event.preventDefault();
          route();
        }
      },
    },
    h('span', { class: 'tab-label' }, tab.label),
    h('span', { class: 'tab-ghost', 'aria-hidden': 'true' }, tab.english),
  ),
);

function renderNav() {
  const inApp = isInApp();
  const active = currentView();

  TABS.forEach((tab, index) => tabLinks[index].classList.toggle('active', tab.key === active));
  document.body.classList.toggle('in-app', inApp);
  const nav = document.getElementById('nav');
  nav.hidden = !inApp;
  nav.replaceChildren(...(inApp ? tabLinks : []));

  const gear = document.getElementById('settings-link');
  gear.hidden = !inApp;
  gear.classList.toggle('active', inApp && active === 'settings');

  document.getElementById('who').textContent = !inApp ? '' : state.user.isGuest ? '게스트 (로그인 전)' : `${state.user.username} 님`;
}

async function loadUser() {
  state.user = await api('GET', 'api/auth/me');
  renderNav();
}

async function signedIn() {
  await loadUser();
  goTo('study');
}

function enterAsGuest() {
  state.guestAllowed = true;
  goTo('study');
}

async function logout() {
  try {
    await api('POST', 'api/auth/logout', {});
  } catch {
    // 세션이 이미 없어도 시작 화면으로 돌려보낸다.
  }
  state.guestAllowed = false;
  await loadUser();
  goTo('auth');
}

async function route() {
  renderNav();
  const main = document.getElementById('main');
  main.replaceChildren(h('p', { class: 'muted' }, '불러오는 중…'));
  const session = { user: state.user, refreshUser: loadUser, signedIn, enterAsGuest, logout };
  try {
    await VIEWS[currentView()](main, session);
  } catch (error) {
    main.replaceChildren(h('p', { class: 'msg error' }, error.message));
  }
}

async function start() {
  document.getElementById('mascot').replaceChildren(createMascot({ size: 40 }));
  await loadUser();
  window.addEventListener('hashchange', route);
  document.getElementById('settings-link').addEventListener('click', (event) => {
    if (location.hash === '#settings') {
      event.preventDefault();
      route();
    }
  });
  await route();
}

start().catch((error) => {
  document.getElementById('main').replaceChildren(h('p', { class: 'msg error' }, `시작에 실패했습니다: ${error.message}`));
});
