import os

def assemble():
    head = """<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title id="pageTitle">AETHELGUARD // Qlobal Kiber Müdafiə & Təhlükəsizlik Zəkası Platforması</title>
  <meta name="description" id="pageMetaDesc" content="AethelGuard — CISA KEV təhdid kəşfiyyatı, 3D qlobal kiber qlobus, 10 elit SOC/OSINT aləti və Sıfır Etibar arxitekturası ilə dövlət və transmilli müəssisələr üçün kiber müdafiə platforması.">

  <!-- Google Fonts: Cormorant Garamond, Inter, JetBrains Mono -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@300;400;500;600&display=swap" rel="stylesheet">

  <!-- Globe.gl 3D WebGL Engine -->
  <script src="https://unpkg.com/globe.gl@2.46.2/dist/globe.gl.min.js"></script>

  <style>
"""

    with open(os.path.join('parts', 'style.css'), 'r', encoding='utf-8') as f:
        style = f.read()

    with open(os.path.join('parts', 'body.html'), 'r', encoding='utf-8') as f:
        body = f.read()

    with open(os.path.join('parts', 'i18n.js'), 'r', encoding='utf-8') as f:
        i18n = f.read()

    with open(os.path.join('parts', 'app.js'), 'r', encoding='utf-8') as f:
        app = f.read()

    full_html = head + style + body + i18n + app

    for target in ['index.html', 'index_v5.html']:
        with open(target, 'w', encoding='utf-8') as f:
            f.write(full_html)
        print(f"Successfully generated {target} ({len(full_html)} chars, {len(full_html.splitlines())} lines).")

if __name__ == '__main__':
    assemble()
