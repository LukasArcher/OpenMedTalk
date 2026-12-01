#!/bin/bash
set -euo pipefail

app=build/ios-simulator/Build/Products/Release-iphonesimulator/OpenMedTalk.app
output=artifacts/ios-screenshots/ipad/en
mkdir -p "$output"
bundle=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
version=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Info.plist")
build=$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$app/Info.plist")
[[ "$bundle" == org.openmedtalk.app && "$version" == 0.3.0 && "$build" == 8 ]]

xcrun simctl list devices available --json > artifacts/ios-capture-devices.json
device=$(python3 - <<'PY'
import json
import re
from pathlib import Path

devices = json.loads(Path('artifacts/ios-capture-devices.json').read_text())['devices']
runtimes = sorted((key for key in devices if re.search(r'\.iOS-\d+(?:-\d+)*$', key)),
                  key=lambda key: tuple(map(int, key.split('.iOS-')[1].split('-'))), reverse=True)
for runtime in runtimes:
    for device in devices[runtime]:
        if 'iPad Pro' in device['name'] and '13-inch' in device['name']:
            print(device['udid'])
            raise SystemExit(0)
raise SystemExit('No supported 13-inch iPad Pro simulator is available')
PY
)

xcrun simctl bootstatus "$device" -b
if ! xcrun simctl status_bar "$device" override --time '9:41' --dataNetwork wifi \
  --wifiMode active --wifiBars 3 --batteryState charged --batteryLevel 100; then
  echo 'Status bar override unavailable; continuing with the simulator defaults' >&2
fi
echo 'Installing the cached OpenMedTalk app'
xcrun simctl install "$device" "$app"
echo 'Launching OpenMedTalk on the iPad simulator'
xcrun simctl launch "$device" "$bundle"
sleep 12
xcrun simctl io "$device" screenshot "$output/01-setup.png"

for route in settings privacy; do
  xcrun simctl openurl "$device" "openmedtalk:///$route"
  sleep 5
  xcrun simctl io "$device" screenshot "$output/$route.png"
done

python3 - "$output" <<'PY'
from pathlib import Path
from struct import unpack
import sys

for png in sorted(Path(sys.argv[1]).glob('*.png')):
    header = png.read_bytes()[:24]
    assert header[:8] == b'\x89PNG\r\n\x1a\n', png
    dimensions = unpack('>II', header[16:24])
    assert dimensions in ((2064, 2752), (2048, 2732)), (png, dimensions)
    print(f'{png.name}: {dimensions[0]} × {dimensions[1]}')
PY
