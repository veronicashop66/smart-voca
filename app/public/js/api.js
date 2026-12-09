// 2026-12-09 - smart-voca - 서버 API 호출 도우미 (상대 경로 api/… 로 호출)
// 파일 위치: app/public/js/api.js

// 주소는 상대 경로 "api/..."로 쓴다. 페이지가 /2026/voca-<학번>/ 아래에서 열리므로 그 기준으로 붙는다.
// "/api/..."(절대 경로)는 프록시가 바꿔 주지 않아 루트로 가서 404가 된다 (2026-12-09 배포 확인).
export async function api(method, url, body) {
  const options = { method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `요청에 실패했습니다 (${res.status})`);
  return data;
}
