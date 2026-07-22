import os
import shutil

ROOT = r"C:\Users\DS\Desktop\aipusula-design-system"

rules = {
    "core/dashboard": ["widget", "dashboard"],
    "core/engine": ["engine", "renderer", "processor"],
    "core/managers": ["manager", "service", "controller"],
}

for root, dirs, files in os.walk(ROOT):
    for file in files:
        if file.startswith("gemini-code-") and file.endswith(".js"):

            old = os.path.join(root, file)

            with open(old, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read(3000).lower()

            folder = None

            for name, words in rules.items():
                if any(word in text for word in words):
                    folder = name
                    break

            if folder:
                target = os.path.join(ROOT, "src", folder)
                os.makedirs(target, exist_ok=True)

                new = os.path.join(target, file.replace("gemini-code-", ""))

                shutil.move(old, new)

                print(file, "->", folder)

print("Bitti")