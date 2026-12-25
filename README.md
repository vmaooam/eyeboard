# 눈 신호 말판

말하기 어려운 분이 그림을 눌러 뜻을 전하는 한국어 의사소통판(AAC)입니다. 그림을 누르면 소리로 말해줍니다.

- `index.html`: 말판 본체. 말과 그림은 모두 이 파일의 `V` 목록에 있습니다.
- `eyeboard14.apk`: 안드로이드 설치 파일 (1.4, 안드로이드 7.0 이상)
- `android/`: 설치 파일을 만드는 소스

## 설치

태블릿에서 바로 설치되지 않으면 USB 디버깅을 켜고 PC에서 설치합니다.

```bash
adb install -r eyeboard14.apk
```

## 설치 파일 만들기

JDK, Python 3, Node.js, 안드로이드 SDK(build-tools 35, platform 35)가 필요합니다. SDK 폴더 안의 위치는 `android/build.sh`를 보세요.

```bash
SDK=/path/to/sdk bash android/build.sh
```

서명 키(`android/key.jks`)는 저장소에 넣지 않습니다. 키가 없으면 새로 만들어지며, 그 경우 기존 앱을 지우고 설치해야 합니다.
