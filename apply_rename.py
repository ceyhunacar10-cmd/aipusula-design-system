import json
import os
import shutil

with open("rename_plan.json", "r", encoding="utf-8") as f:
    plan = json.load(f)

for item in plan:
    old = item["old"]
    new = item["new"]

    if not os.path.exists(old):
        print("YOK:", old)
        continue

    os.makedirs(os.path.dirname(new), exist_ok=True)

    shutil.move(old, new)

    print("TAŞINDI:")
    print(old)
    print("->")
    print(new)

print("BİTTİ")