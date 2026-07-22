import os
import json

ROOT = r"C:\Users\DS\Desktop\aipusula-design-system"

folders = {
    "tokens": "src/styles/tokens",
    "layout": "src/styles/layout",
    "components": "src/styles/components",
    "forms": "src/styles/forms",
    "effects": "src/styles/effects"
}

plan = []

count = 0

for root, dirs, files in os.walk(ROOT):
    for file in files:
        if file.startswith("gemini-code-") and file.endswith(".css"):

            src = os.path.join(root, file)

            with open(src, "r", encoding="utf-8") as f:
                text = f.read(3000).lower()

            if "shadow" in text:
                folder = "tokens"
                name = "shadow-tokens.css"

            elif ":root" in text or "--" in text:
                folder = "tokens"
                name = f"design-token-{count}.css"

            elif "button" in text:
                folder = "components"
                name = f"button-{count}.css"

            elif "card" in text:
                folder = "components"
                name = f"card-{count}.css"

            elif "modal" in text:
                folder = "components"
                name = f"modal-{count}.css"

            elif "grid" in text or "container" in text:
                folder = "layout"
                name = f"layout-{count}.css"

            elif "input" in text or "form" in text:
                folder = "forms"
                name = f"form-{count}.css"

            elif "animation" in text or "transition" in text:
                folder = "effects"
                name = f"effect-{count}.css"

            else:
                continue

            new = os.path.join(
                ROOT,
                folders[folder],
                name
            )

            plan.append({
                "old": src,
                "new": new
            })

            count += 1

with open("rename_plan.json","w",encoding="utf-8") as f:
    json.dump(plan,f,indent=2)

print(f"{len(plan)} dosya planlandı")