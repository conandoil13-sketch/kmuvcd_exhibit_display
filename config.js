// 전시 화면 설정. 숫자만 바꾸고 저장한 뒤 화면을 새로 고침(또는 다시 시작)하세요.
window.EXHIBIT_CONFIG = {
  title: '2026-2 KMUVCD 과제전',                    // 화면 오른쪽 위 제목. 비워두면 표시 안 함. 예: '2026-2 KMUVCD 과제전'
  theme: 1,                     // 바탕색 1 쿨화이트 · 2 연보라 · 3 연청록 · 4 남색 · 5 진청록
  idleSeconds: 90,              // 이 시간(초) 동안 조작이 없으면 처음 목록으로 돌아가며 순서를 섞음
  idleSecondsWhileViewing: 180, // 웹 작업·링크를 보는 중이거나 영상이 재생 중일 때의 대기 시간(초)
  refreshSeconds: 5,            // 작업 폴더를 확인하는 간격(초)
  columnWidth: 300,             // 목록 한 칸의 너비(px)
  thumbMaxHeight: 520           // 썸네일 최대 높이(px). 아주 긴 세로 작업이 화면을 덮지 않게 함
};
