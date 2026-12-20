import { CodeTab } from './types';

export interface CodeToken {
  text: string;
  kind:
    | 'plain'
    | 'comment'
    | 'keyword'
    | 'string'
    | 'number'
    | 'function'
    | 'tag'
    | 'attr'
    | 'property'
    | 'punctuation';
}

export const CODE_FILES: Record<CodeTab, { language: string; content: string }> = {
  'index.html': {
    language: 'HTML',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Tulip Bouquet Studio</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body class="theme-day">
  <!-- Full-viewport interactive botanical canvas -->
  <main class="scene">
    <canvas id="bouquet-canvas" aria-label="Interactive tulip bouquet"></canvas>

    <div class="action-bar">
      <button id="bloom-btn" class="primary-btn">Bloom</button>
    </div>

    <!-- Collapsible customization drawer -->
    <button id="customize-toggle" aria-label="Customize bouquet">Customize</button>
    <aside id="customize-panel" hidden>
      <h2>Bouquet Options</h2>
      <div id="color-pickers"></div>
      <input id="tulip-count" type="range" min="3" max="15" value="10" />
      <input id="ribbon-color" type="color" value="#eb6c99" />
    </aside>
  </main>

  <!-- VS Code-style live source viewer -->
  <footer id="code-panel" class="vscode-dark"></footer>
  <script src="script.js"></script>
</body>
</html>`,
  },
  'style.css': {
    language: 'CSS',
    content: `/* Tulip Bouquet Studio — Offline System Styling */
:root {
  --bg-top: #f3f6f4;
  --bg-bottom: #efe7e2;
  --accent: #eb6c99;
  --paper: #f8f6f2;
  --vscode-bg: #1e1e1e;
  --vscode-bar: #007acc;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

.scene {
  position: relative;
  width: 100%;
  height: 65vh;
  background: linear-gradient(180deg, var(--bg-top), var(--bg-bottom));
  overflow: hidden;
}

#bouquet-canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: manipulation;
}

.primary-btn {
  padding: 12px 28px;
  border: none;
  border-radius: 999px;
  background: #ffffff;
  color: #2c2026;
  font-weight: 600;
  box-shadow: 0 10px 26px rgba(42, 24, 34, 0.14);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.primary-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 32px rgba(42, 24, 34, 0.2);
}

.vscode-dark {
  height: 35vh;
  background: var(--vscode-bg);
  color: #d4d4d4;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}`,
  },
  'script.js': {
    language: 'JavaScript',
    content: `// Interactive Tulip Bouquet — Pure HTML5 Canvas Engine
const bouquet = {
  tulipCount: 10,
  flowerSize: 1.0,
  theme: "day",
  petalFall: true,
  sparkles: true,
};

const ribbon = {
  color: "#eb6c99",
  style: "classic",
};

const wrapping = {
  color: "#f8f6f2",
  style: "cone",
};

const butterfly = {
  style: "monarch",
  count: 2,
  speed: 1.0,
};

function drawTulip(ctx, tulip, bloom) {
  const spread = 0.11 + easeOutBack(bloom) * 0.62;
  drawLayeredPetals(ctx, tulip.color, spread, tulip.petals);
  if (bloom > 0.22) {
    drawStamen(ctx, bloom);
  }
}

function drawWrapping(ctx, style, color) {
  // Layered folds, soft shadows & subtle kraft paper grain
  renderPaperFolds(ctx, style, color);
}

function drawRibbon(ctx, color, style, time) {
  const sway = Math.sin(time * 1.45) * 6.5;
  renderBowAndTails(ctx, color, style, sway);
}

function triggerBloomSequence(tulips) {
  tulips.forEach((flower, index) => {
    flower.targetBloom = 1;
    flower.delay = index * 0.48; // smooth 0.5s stagger
  });
}

function animate(ts) {
  updatePhysics(ts);
  renderScene();
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);`,
  },
};

const JS_KEYWORDS = new Set([
  'const',
  'let',
  'var',
  'function',
  'return',
  'if',
  'else',
  'for',
  'new',
  'true',
  'false',
  'null',
  'export',
  'import',
  'from',
]);

/** Pure lightweight tokenizer mapping lines into VS Code Dark+ token categories */
export function tokenizeCodeLine(line: string, tab: CodeTab): CodeToken[] {
  const tokens: CodeToken[] = [];
  if (!line) return tokens;

  if (tab === 'index.html') {
    const trimmed = line.trim();
    if (trimmed.startsWith('<!--')) {
      return [{ text: line, kind: 'comment' }];
    }
    const regex = /(<\/?[\w-]+|\/?>|"[^"]*"|[\w-]+(?==)|[^<>"\s]+|\s+)/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(line)) !== null) {
      const part = m[0];
      if (part.startsWith('<')) {
        tokens.push({ text: part, kind: 'tag' });
      } else if (part === '>' || part === '/>' || part === '=') {
        tokens.push({ text: part, kind: 'punctuation' });
      } else if (part.startsWith('"')) {
        tokens.push({ text: part, kind: 'string' });
      } else if (/^[\w-]+$/.test(part) && line[m.index + part.length] === '=') {
        tokens.push({ text: part, kind: 'attr' });
      } else {
        tokens.push({ text: part, kind: 'plain' });
      }
    }
    return tokens;
  }

  if (tab === 'style.css') {
    const trimmed = line.trim();
    if (trimmed.startsWith('/*')) {
      return [{ text: line, kind: 'comment' }];
    }
    const regex = /(--[\w-]+|[\w-]+(?=\s*:)|#[0-9a-fA-F]{3,8}|\d+(?:\.\d+)?(?:px|vh|vw|s|ms|%)?|\.[a-zA-Z_-]+|#[a-zA-Z_-]+|"[^"]*"|[{}:;,()]|\s+|[^\s{}:;,()]+)/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(line)) !== null) {
      const part = m[0];
      if (part.startsWith('"')) {
        tokens.push({ text: part, kind: 'string' });
      } else if (part.startsWith('--') || (trimmed.includes(':') && m.index < line.indexOf(':') && /^[\w-]+$/.test(part))) {
        tokens.push({ text: part, kind: 'property' });
      } else if (/^\d/.test(part) || /^#[0-9a-fA-F]{3,8}$/.test(part)) {
        tokens.push({ text: part, kind: 'number' });
      } else if (/^\.[a-zA-Z_-]+$/.test(part) || /^#[a-zA-Z_-]+$/.test(part)) {
        tokens.push({ text: part, kind: 'tag' });
      } else if (/^[{}:;,()]$/.test(part)) {
        tokens.push({ text: part, kind: 'punctuation' });
      } else {
        tokens.push({ text: part, kind: 'plain' });
      }
    }
    return tokens;
  }

  // JavaScript tokenizer
  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const regex = /("[^"]*"|'[^']*'|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_]\w*\b(?=\s*\()|\b[a-zA-Z_]\w*\b|[{}()[\].,;:=+\-*/<>]|\s+|.)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(codePart)) !== null) {
    const part = m[0];
    if (part.startsWith('"') || part.startsWith("'")) {
      tokens.push({ text: part, kind: 'string' });
    } else if (/^\d/.test(part)) {
      tokens.push({ text: part, kind: 'number' });
    } else if (JS_KEYWORDS.has(part)) {
      tokens.push({ text: part, kind: 'keyword' });
    } else if (/^[a-zA-Z_]\w*$/.test(part) && codePart.slice(m.index + part.length).trimStart().startsWith('(')) {
      tokens.push({ text: part, kind: 'function' });
    } else if (/^[{}()[\].,;:=+\-*/<>]$/.test(part)) {
      tokens.push({ text: part, kind: 'punctuation' });
    } else {
      tokens.push({ text: part, kind: 'plain' });
    }
  }

  if (commentPart) {
    tokens.push({ text: commentPart, kind: 'comment' });
  }
  return tokens;
}

/** VS Code Dark+ color palette matching exact editor syntax highlighting */
export const VSCODE_TOKEN_COLOR: Record<CodeToken['kind'], string> = {
  plain: '#d4d4d4',
  comment: '#6a9955',
  keyword: '#569cd6',
  string: '#ce9178',
  number: '#b5cea8',
  function: '#dcdcaa',
  tag: '#569cd6',
  attr: '#9cdcfe',
  property: '#9cdcfe',
  punctuation: '#d4d4d4',
};
