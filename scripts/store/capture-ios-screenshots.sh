#!/bin/bash
set -euo pipefail
pnpm exec tsx scripts/store/create-ios-capture-flows.ts
xcrun simctl list devices available --json > artifacts/ios-capture-devices.json
python3 - <<'PY' > artifacts/ios-capture-devices.tsv
import json
from pathlib import Path
all_devices = [d for devices in json.loads(Path('artifacts/ios-capture-devices.json').read_text())['devices'].values() for d in devices]
phones = ['iPhone 17 Pro', 'iPhone 16 Pro', 'iPhone 15 Pro']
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
    maestro --device "$device" test --test-output-dir "artifacts/ios-screenshots/$kind/$locale" "artifacts/ios-capture-flows/$locale.yaml"
  done
  xcrun simctl shutdown "$device"
done < artifacts/ios-capture-devices.tsv
