// 2026-12-09 - smart-voca - 마스코트 SVG 생성 (학사모, 동그란 안경, 로그인 화면 등장 애니메이션)
// 파일 위치: app/public/js/mascot.js
// 마스코트는 이 파일 하나가 원본이다. 안경과 반짝임을 따로 움직이려고 SVG 요소를 직접 만든다.

const MASCOT_MARKUP = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="스마트 보카 마스코트">
  <!-- 얼굴과 학사모는 한 그룹에서 같이 축소해 학사모가 머리 위에 놓이게 한다 -->
  <g transform="translate(50 61) scale(0.8) translate(-50 -50)">
    <circle cx="50" cy="50" r="46" fill="#f97316"/>
    <g class="cap">
      <path d="M86 -6 V12" fill="none" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>
      <circle cx="86" cy="14" r="3.5" fill="#fbbf24"/>
      <path d="M28 -6 V6 Q50 14 72 6 V-6 L50 2 Z" fill="#292524"/>
      <polygon points="50,-24 94,-10 50,4 6,-10" fill="#292524"/>
    </g>
    <g class="glasses">
      <circle cx="34" cy="54" r="11" fill="#fff7ed" stroke="#292524" stroke-width="4"/>
      <circle cx="66" cy="54" r="11" fill="#fff7ed" stroke="#292524" stroke-width="4"/>
      <path d="M45 53 Q50 50 55 53" fill="none" stroke="#292524" stroke-width="4" stroke-linecap="round"/>
      <path d="M23 51 L13 47" fill="none" stroke="#292524" stroke-width="4" stroke-linecap="round"/>
      <path d="M77 51 L87 47" fill="none" stroke="#292524" stroke-width="4" stroke-linecap="round"/>
      <circle cx="36" cy="55" r="3.8" fill="#292524"/>
      <circle cx="64" cy="55" r="3.8" fill="#292524"/>
    </g>
    <path d="M36 72 Q56 86 72 68" fill="none" stroke="#292524" stroke-width="5" stroke-linecap="round"/>
  </g>
  <!-- 오른쪽 안경 옆에서 뜨는 반짝이 -->
  <g class="sparkles" fill="#fde68a" stroke="#fbbf24" stroke-width="0.8">
    <path class="spark s1" d="M88 40 Q88 46 94 46 Q88 46 88 52 Q88 46 82 46 Q88 46 88 40 Z"/>
    <path class="spark s2" d="M94 58 Q94 62 98 62 Q94 62 94 66 Q94 62 90 62 Q94 62 94 58 Z"/>
    <path class="spark s3" d="M80 33 Q80 37 84 37 Q80 37 80 41 Q80 37 76 37 Q80 37 80 33 Z"/>
  </g>
</svg>`;

// size: 픽셀 크기. intro: true면 로그인 화면용 등장 애니메이션(안경 으쓱 + 반짝임)을 붙인다.
export function createMascot({ size = 40, intro = false } = {}) {
  const template = document.createElement('template');
  template.innerHTML = MASCOT_MARKUP.trim();
  const svg = template.content.firstElementChild;
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.classList.add('mascot');
  if (intro) svg.classList.add('intro');
  return svg;
}
