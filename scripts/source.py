"""Write apps.json, the source AltStore and SideStore read for updates."""
import datetime, json, os, plistlib, re, sys, zipfile
ipa, tag, repo = sys.argv[1:4]
with zipfile.ZipFile(ipa) as z:
    name = next(n for n in z.namelist() if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", n))
    info = plistlib.loads(z.read(name))
old = {}
if os.path.exists("apps.json"):
    old = json.load(open("apps.json"))["apps"][0]
version = {
    "version": info["CFBundleShortVersionString"],
    "buildVersion": str(info["CFBundleVersion"]),
    "date": datetime.date.today().isoformat(),
    "localizedDescription": f"OpenBar {tag}",
    "downloadURL": f"https://github.com/{repo}/releases/download/{tag}/OpenBar.ipa",
    "size": os.path.getsize(ipa),
    "minOSVersion": info.get("MinimumOSVersion", "15.0"),
}
versions = [version] + [v for v in old.get("versions", []) if v["version"] != version["version"]]
app = {
    "name": "OpenBar",
    "bundleIdentifier": info["CFBundleIdentifier"],
    "developerName": "margbug01 (unofficial iOS build)",
    "localizedDescription": "Unofficial iOS build of OpenBar, an open-source charting app.",
    "iconURL": "https://raw.githubusercontent.com/margbug01/OpenBar/main/work/assets/icon.png",
    "versions": versions[:10],
    "appPermissions": {"entitlements": [], "privacy": {k: v for k, v in info.items() if k.endswith("UsageDescription")}},
}
json.dump({"name": "OpenBar iOS", "identifier": "openbar-ios." + repo.split("/")[0].lower(), "apps": [app], "news": []}, open("apps.json", "w"), indent=2)
