"""Set OpenBar's mygo.json to make an unsigned .ipa."""
import json, sys
p = sys.argv[1]
c = json.load(open(p))
c.setdefault("ios", {})["distribution"] = "unsigned"
c.pop("updates", None)  # desktop updater; it does nothing on phones
json.dump(c, open(p, "w"), indent=2)
