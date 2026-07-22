import os

ROOT = r"C:\Users\DS\Desktop\aipusula-design-system"

rules = {
    "components/loaders": ["skeleton", "loader", "spinner", "progress"],
    "components/buttons": ["button", "btn"],
    "components/cards": ["card"],
    "components/modals": ["modal", "dialog"],
    "forms": ["input", "form", "select"],
    "effects": ["animation", "transition", "gradient", "glow"],
    "layout": ["grid", "container", "flex"],
    "tokens": [":root", "--color", "--radius"],
}

for root, dirs, files in os.walk(ROOT):
    for file in files:
        if file.startswith("gemini-code-") and file.endswith(".css"):
            path = os.path.join(root, file)

            with open(path, "r", encoding="utf-8") as f:
                text = f.read(4000).lower()

            category = "unknown"

            for name, keys in rules.items():
                if any(k in text for k in keys):
                    category = name
                    break

            print(file, "=>", category)