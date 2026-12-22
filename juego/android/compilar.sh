#!/bin/bash
# Compila el APK sin Android Studio. En Ubuntu/Debian:
#   sudo apt install default-jdk aapt apksigner zipalign dalvik-exchange libandroid-23-java
set -euo pipefail
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
SAL=../LigaDeLasEstrellas.apk
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/clases" "$T/assets"
cp -r ../www "$T/assets/www"
javac --release 8 -Xlint:-options -encoding UTF-8 -cp "$JAR" -d "$T/clases" $(find src -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/clases"
aapt package -f -M AndroidManifest.xml -S res -A "$T/assets" -I "$JAR" -F "$T/base.apk"
(cd "$T" && aapt add base.apk classes.dex >/dev/null)
zipalign -f 4 "$T/base.apk" "$T/alineado.apk"
# Clave de pruebas (contraseña pública «android»): permite actualizar sin perder partidas
[ -f debug.keystore ] || keytool -genkeypair -keystore debug.keystore -storepass android -keypass android -alias juego \
  -keyalg RSA -keysize 2048 -validity 20000 -dname "CN=Liga de las Estrellas"
apksigner sign --ks debug.keystore --ks-pass pass:android --out "$SAL" "$T/alineado.apk"
rm -f "$SAL.idsig"
apksigner verify --verbose "$SAL" | grep -E '^Verif'
ls -lh "$SAL"
