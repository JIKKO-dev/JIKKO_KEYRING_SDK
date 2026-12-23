# 직코 AI 키링 웹 시리얼 SDK

직코 AI 키링(애니멀 타입)을 웹페이지에서 쉽게 쓰기 위한 JavaScript SDK입니다.
키링과 웹페이지가 주고받는 JSON 쪽지(애니멀키링 Web Serial JSON 프로토콜 v2)를 대신 처리해 주므로,
바이브코딩 수업에서 AI에게 "이렇게 해 줘"라고만 요청해도 키링이 반응하는 웹페이지를 만들 수 있습니다.

> v0.1 · 키링 웹 시리얼 **테스트 펌웨어**(프로토콜 v2)용 · 크롬/엣지(PC)에서 동작

## 불러오기

피코클래스 등 AI 코딩 도구는 jsDelivr · unpkg · cdnjs 주소만 쓰는 경우가 많아 jsDelivr 주소를 씁니다.

```html
<script src="https://cdn.jsdelivr.net/gh/JIKKO-dev/JIKKO_KEYRING_SDK@v0.1/v0.1/jikko-keyring.js"></script>
```

## 예시
- [키링 펫 돌보기](v0.1/example-pet.html) — `키링 없이 시험`을 누르면 키링이 없어도 화면의 가짜 키링으로 해 볼 수 있어요.

## 함수

| 하는 일 | 함수 |
|---|---|
| 연결 · 끊기 | `keyring.connect()` (버튼 클릭 안에서) · `keyring.connect({demo:true})` 키링 없이 시험 · `keyring.disconnect()` |
| 연결 알림 | `keyring.onConnect(fn)` · `keyring.onDisconnect(fn)` · `keyring.connected` |
| 버튼 · 터치 | `keyring.onPress(이름, fn)` · `keyring.onRelease(이름, fn(누른ms))` · `keyring.onHold(이름, ms, fn)` · `keyring.isPressed(이름)` — 이름: `'left'` `'right'` `'touch'` |
| 소리 | `keyring.onSound(fn(db))` · 지금 값 `keyring.db` |
| 밝기 | `keyring.onLight(fn(lux))` · 지금 값 `keyring.lux` |
| 기울기 | `keyring.onTilt(fn(t))` — `t.x` 왼쪽 −, 오른쪽 + (°) · 지금 값 `keyring.tilt` |
| 흔들기 | `keyring.onShake(fn(g), 기준=1.5)` — 0.5초에 한 번까지 |
| 표정 | `keyring.face(이름)` — neutral happy sad angry confused tired sleep curious mischievous squint dizzy wink exhausted shy realized crying scared broken love sparkling (한글 '하트', '웃음' 등도 됨) |
| LED 4개 | `keyring.led(색, 밝기0~100)` · `keyring.ledOne(1~4, 색)` · `keyring.ledOff()` — 색: `'#FF66AA'`, `'red'`, `'분홍'` 등 |
| 소리 내기 | `keyring.play(효과음)` — jump coin laser alarm success countdown failure magic · `keyring.tone(Hz, ms)` · `keyring.stopSound()` |
| 쪽지 보기 | `keyring.showLog(요소id, 줄수)` · `keyring.onMessage(fn(쪽지, 'in'|'out'))` |

- 센서 함수를 부르면 SDK가 키링에 "계속 보내 줘"를 자동으로 부탁합니다(소리 0.2초, 밝기 0.5초, 기울기 0.05초마다).
- 같은 표정 · 같은 LED는 다시 보내지 않아서 게임 반복문 안에서 불러도 괜찮습니다.

## AI(피코클래스 등)에게 붙여 넣는 카드

```
[직코 키링 SDK] 이 웹페이지는 직코 AI 키링을 써. 아래 규칙을 꼭 지켜 줘.
- <head>에 <script src="https://cdn.jsdelivr.net/gh/JIKKO-dev/JIKKO_KEYRING_SDK@v0.1/v0.1/jikko-keyring.js"></script>를 넣어. 키링과의 통신은 이 SDK의 keyring 함수로만 하고, Web Serial 코드를 직접 쓰지 마.
- 연결: '키링 연결' 버튼을 누르면 keyring.connect(), '키링 없이 시험' 버튼을 누르면 keyring.connect({demo:true}). 연결 상태는 keyring.onConnect(fn), keyring.onDisconnect(fn)으로 보여 줘.
- 버튼·터치: keyring.onPress(이름, fn), keyring.onRelease(이름, fn(누른ms)), keyring.onHold(이름, ms, fn). 이름은 'left', 'right', 'touch'.
- 센서: keyring.onSound(fn(db)) 소리 크기, keyring.onLight(fn(lux)) 밝기, keyring.onTilt(fn(t)) 기울기(t.x는 왼쪽이 −, 오른쪽이 +), keyring.onShake(fn) 세게 흔들면. 지금 값은 keyring.db, keyring.lux, keyring.tilt.x
- 키링 반응: keyring.face(표정), keyring.led(색, 밝기0~100), keyring.ledOff(), keyring.play(효과음)
  표정: neutral happy sad angry confused tired sleep curious mischievous squint dizzy wink exhausted shy realized crying scared broken love sparkling
  효과음: jump coin laser alarm success countdown failure magic
- 화면 아래에 작은 칸을 만들고 keyring.showLog(그 칸의 id, 5)로 주고받는 쪽지를 보여 줘.
```

---
© 2026 JIKKO · makeitnow
