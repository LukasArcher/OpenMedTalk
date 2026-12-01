#!/bin/bash
set -euo pipefail
mkdir -p artifacts/ios-screenshots
xcrun simctl list devices available --json > artifacts/ios-capture-devices.json
python3 - <<'PY' > artifacts/ios-capture-devices.tsv
import json
from pathlib import Path
all_devices = [d for devices in json.loads(Path('artifacts/ios-capture-devices.json').read_text())['devices'].values() for d in devices]
phones = ['iPhone 17 Pro', 'iPhone 17', 'iPhone 16 Pro', 'iPhone 15 Pro']
phone = next((d for name in phones for d in all_devices if d['name'] == name), None)
tablet = next((d for d in all_devices if 'iPad Pro' in d['name'] and '13-inch' in d['name']), None)
if not phone or not tablet:
    raise SystemExit('Required App Store screenshot simulator sizes are unavailable')
for kind, device in [('iphone', phone), ('ipad', tablet)]:
    print(kind + '\t' + device['udid'])
PY
while IFS=$'\t' read -r kind device; do
  xcrun simctl boot "$device"
  xcrun simctl bootstatus "$device" -b
  xcrun simctl status_bar "$device" override --time '9:41' --dataNetwork wifi --wifiMode active --wifiBars 3 --batteryState charged --batteryLevel 100
  xcrun simctl install "$device" build/ios-simulator/Build/Products/Release-iphonesimulator/OpenMedTalk.app
  for locale in en da; do
    xcrun simctl uninstall "$device" org.openmedtalk.app || true
    xcrun simctl install "$device" build/ios-simulator/Build/Products/Release-iphonesimulator/OpenMedTalk.app
    output="artifacts/ios-screenshots/$kind/$locale"
    mkdir -p "$output"
    xcrun simctl launch "$device" org.openmedtalk.app
    xcrun simctl io "$device" screenshot "$output/simulator-launch.png"
    result="$output/capture.xcresult"
    status=0
    xcodebuild test -workspace apps/mobile/ios/OpenMedTalk.xcworkspace -scheme StoreScreenshots -configuration Release -destination "id=$device" -jobs 2 -derivedDataPath build/ios-simulator -resultBundlePath "$result" -parallel-testing-enabled NO -test-timeouts-enabled YES -maximum-test-execution-time-allowance 240 -only-testing:"StoreScreenshots/StoreScreenshots/test_$locale" ARCHS=arm64 CODE_SIGNING_ALLOWED=NO 2>&1 | tee "$output/xcodebuild.log" | awk '/Test Case|Test Suite|t =|error:|failed|BUILD SUCCEEDED/ { print; fflush() }' || status=$?
    if [ -d "$result" ]; then
      xcrun xcresulttool export attachments --path "$result" --output-path "$output/attachments"
    fi
    if [ "$status" -ne 0 ]; then
      tail -n 100 "$output/xcodebuild.log"
      exit "$status"
    fi
  done
  xcrun simctl shutdown "$device"
done < artifacts/ios-capture-devices.tsv
