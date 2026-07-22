import os

ROOT = r"C:\Users\DS\Desktop\aipusula-design-system"

rules = {
    "core/dashboard": ["widget", "dashboard"],
    "core/engine": ["engine", "renderer", "processor"],
    "core/managers": ["manager", "service", "controller"],
    "components": ["component", "button", "card", "modal"],
    "hooks": ["hook", "use"],
    "utils": ["helper", "util", "format"],
    "config": ["config", "constant"],
}

for root, dirs, files in os.walk(ROOT):
    for file in files:
        if file.startswith("gemini-code-") and file.endswith(".js"):

            path = os.path.join(root, file)

            with open(path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read(3000).lower()

            category = "unknown"

            for name, keys in rules.items():
                if any(k in text for k in keys):
                    category = name
                    break

            print(file, "=>", category)