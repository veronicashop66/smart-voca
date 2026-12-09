// 2026-12-09 - smart-voca - 시작 화면: 로그인·회원가입, 게스트 둘러보기 (FR-041). 기존 account.js를 대체
// 파일 위치: app/public/js/views/auth.js

import { h, message } from '../dom.js';
import { api } from '../api.js';
import { createMascot } from '../mascot.js';

function credentialForm(title, buttonLabel, path, onDone) {
  const username = h('input', { type: 'text', placeholder: '아이디 (영문, 숫자, _ 3~20자)', autocomplete: 'username' });
  const password = h('input', { type: 'password', placeholder: '비밀번호 (8자 이상)', autocomplete: 'current-password' });
  const feedback = h('div');
  const submit = h('button', { class: 'primary' }, buttonLabel);
  submit.addEventListener('click', async () => {
    feedback.replaceChildren();
    try {
      await api('POST', path, { username: username.value, password: password.value });
      await onDone();
    } catch (error) {
      feedback.replaceChildren(message(error.message, 'error'));
    }
  });
  return h('div', { class: 'panel' }, h('h2', null, title), h('div', { class: 'row' }, username, password, submit), feedback);
}

// session: app.js가 넘기는 동작 묶음 (signedIn, enterAsGuest)

// 로그인 화면 제목: "smart"와 "voca"를 두 줄로 나눠 쓴다. 안경 움직임이 끝난 뒤 글자가 하나씩 튀어 오른다.
const TEXT_START = 1.25; // 안경 움직임(0.25s + 1s)이 끝난 뒤 시작 (초)
const LETTER_STEP = 0.07;
const LINE_GAP = 0.35;   // voca가 나오기 시작하는 시각 간격 (초)

function spelled(word, startDelay) {
  return h(
    'span',
    { class: 'word', 'aria-hidden': 'true' },
    [...word].map((ch, i) => h('span', { class: 'letter', style: `animation-delay: ${(startDelay + i * LETTER_STEP).toFixed(2)}s` }, ch)),
  );
}

function brandTitle() {
  const vocaStart = TEXT_START + 'smart'.length * LETTER_STEP + LINE_GAP;
  return h('h2', { class: 'brand', 'aria-label': 'smart voca' }, spelled('smart', TEXT_START), spelled('voca', vocaStart));
}

// 처음에는 로그인 폼만 보이고, "회원가입" 링크를 눌러야 가입 폼이 나온다.
export function renderAuth(main, session) {
  const loginPanel = credentialForm('로그인', '로그인', 'api/auth/login', session.signedIn);
  const signupPanel = credentialForm('회원 가입', '가입하기', 'api/auth/register', session.signedIn);
  const switchLine = h('p', { class: 'muted switch' });

  // 보이는 폼이 바뀔 때 새 폼이 방향을 가지고 부드럽게 나타나게 한다 (CSS 애니메이션 "form-in")
  function playEnter(panel) {
    panel.classList.remove('enter');
    void panel.offsetWidth; // 같은 애니메이션을 다시 재생하려면 강제로 다시 그린다
    panel.classList.add('enter');
  }

  function showMode(mode) {
    const signup = mode === 'signup';
    const showing = signup ? signupPanel : loginPanel;
    const hiding = signup ? loginPanel : signupPanel;
    hiding.hidden = true;
    showing.hidden = false;
    playEnter(showing);
    switchLine.replaceChildren(
      signup ? '이미 계정이 있으신가요? ' : '계정이 없으신가요? ',
      h('button', { class: 'link', onclick: () => showMode(signup ? 'login' : 'signup') }, signup ? '로그인' : '회원가입'),
    );
  }
  showMode('login');

  main.replaceChildren(
    h(
      'section',
      { class: 'auth' },
      createMascot({ size: 160, intro: true }),
      brandTitle(),
      h('p', { class: 'muted' }, '로그인하면 암기와 시험 기록이 계정별로 나뉘어 저장됩니다.'),
      loginPanel,
      signupPanel,
      switchLine,
      h('button', { class: 'link guest', onclick: () => session.enterAsGuest() }, '게스트로 둘러보기'),
    ),
  );
}
