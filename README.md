# 아이보드

말하기 어려운 분이 그림을 눌러 뜻을 전하는 한국어 의사소통판(AAC)입니다. 그림을 누르면 소리로 말해줍니다.

- `index.html`: 말판 본체. 말과 그림은 모두 이 파일의 `V` 목록에 있습니다.
- `eyeboard16.apk`: 안드로이드 설치 파일 (1.6, 안드로이드 7.0 이상)
- `android/`: 설치 파일을 만드는 소스
- `claude/make.py`: 글자판에 "문장 만들기"를 더한 클로드 시험판을 만든다 (claude.ai에서만 작동)
- `mouth/`: 입모양 말 학습. `index.html`은 카메라 확인, `learn.html`은 단어장·녹화·시험·쓰기, `match.js`는 비교 계산. 기록은 그 기기의 브라우저 안에만 남습니다. 영상은 저장하거나 보내지 않습니다. `mouth/lib`은 MediaPipe(Apache-2.0)입니다.

## 설치

태블릿에서 바로 설치되지 않으면 USB 디버깅을 켜고 PC에서 설치합니다.

```bash
adb install -r eyeboard16.apk
```

## 말과 그림 고치기 (다시 설치하지 않음)

앱은 열릴 때 공개 저장소 [eyeboard-page](https://github.com/vmaooam/eyeboard-page)의 `app.html`을 받아두고, 다음에 열 때 보여줍니다. 인터넷이 없으면 마지막으로 받은 말판을 씁니다.

1. `index.html`을 고칩니다.
2. `python3 android/make_assets.py`를 실행합니다.
3. 만들어진 `android/assets/index.html`을 `eyeboard-page`의 `app.html`로 복사해 올립니다.

앱 이름이나 `MainActivity.java`를 바꿀 때만 설치 파일을 새로 만듭니다.

## 설치 파일 만들기

JDK, Python 3, Node.js, 안드로이드 SDK(build-tools 35, platform 35)가 필요합니다. SDK 폴더 안의 위치는 `android/build.sh`를 보세요.

```bash
SDK=/path/to/sdk bash android/build.sh
```

서명 키(`android/key.jks`)는 저장소에 넣지 않습니다. 키가 없으면 새로 만들어지며, 그 경우 기존 앱을 지우고 설치해야 합니다.

블루투스 리모컨이나 키보드의 방향 버튼, 확인(Enter), 뒤로가기(Esc)로도 쓸 수 있습니다.
