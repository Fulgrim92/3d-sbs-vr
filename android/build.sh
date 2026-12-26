#!/bin/bash
# Builds ../Skywalk3D-three.apk (package dev.skywalk.three, installs beside the original app). SDK = folder holding build-tools (bt/*) and platform (pf/android-34) from the Android SDK.
set -e
S=${SDK:-/tmp/claude-0/s/584410812072/scratchpad/apk/sdk}; BT=$(ls -d $S/bt/*/); JAR=$S/pf/android-34/android.jar
B=$(mktemp -d); mkdir -p assets $B/gen $B/cls $B/dex
node ../link/build.mjs
cp ${TRACKS:-../film/films.json} assets/films.json
rm -rf assets/pre; cp -r pre assets/pre # pictures on the buttons, film/previews.py
rm -rf assets/films; if [ -n "$FILMS" ]; then mkdir assets/films; cp $FILMS assets/films/; fi
$BT/aapt2 compile --dir res -o $B/res.zip
$BT/aapt2 link -0 mp4 -I $JAR --manifest AndroidManifest.xml -A assets --java $B/gen -o $B/base.apk $B/res.zip --min-sdk-version 26 --target-sdk-version 34 --version-code ${VC:-1} --version-name three-${VC:-1}
javac -nowarn -g:none -source 8 -target 8 -cp $JAR -d $B/cls src/dev/skywalk/three/*.java $(find $B/gen -name "*.java")
$BT/d8 --lib $JAR --min-api 26 --output $B/dex $(find $B/cls -name "*.class")
test -s $B/dex/classes.dex
(cd $B/dex && zip -q -j ../base.apk classes.dex)
$BT/zipalign -f 4 $B/base.apk $B/aligned.apk
$BT/apksigner sign --ks ${KS:-../../skywalk/skywalk-release.keystore} --ks-pass pass:skywalk3d --key-pass pass:skywalk3d --out ../Skywalk3D-three.apk $B/aligned.apk
$BT/apksigner verify ../Skywalk3D-three.apk && echo SIGNED_OK
