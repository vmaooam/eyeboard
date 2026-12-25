#!/bin/bash
# 사용: SDK=/home/user/sdk ./build.sh
set -e; cd "$(dirname "$0")"
BT=${SDK:-/home/user/sdk}/build-tools/android-15; J=${SDK:-/home/user/sdk}/platform-35/android-35/android.jar
python3 make_assets.py; rm -rf out; mkdir -p out/c
$BT/aapt2 compile --dir res -o out/res.zip
$BT/aapt2 link -o out/a.apk -I $J --manifest AndroidManifest.xml -A assets out/res.zip
javac -nowarn --release 8 -cp $J -d out/c $(find src -name '*.java')
$BT/d8 --release --min-api 24 --lib $J --output out $(find out/c -name '*.class')
(cd out && zip -q a.apk classes.dex)
$BT/zipalign -f 4 out/a.apk out/b.apk
[ -f key.jks ] || keytool -genkeypair -keystore key.jks -storepass eyeboard -alias k -keyalg RSA -keysize 2048 -validity 20000 -dname "CN=eyeboard"
$BT/apksigner sign --ks key.jks --ks-pass pass:eyeboard --min-sdk-version 21 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled false --out ../eyeboard15.apk out/b.apk
rm -rf out ../eyeboard15.apk.idsig
