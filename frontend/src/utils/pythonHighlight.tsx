import React from 'react';

const PYTHON_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
  'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
  'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
  'while', 'with', 'yield',
]);

const PYTHON_BUILTINS = new Set([
  'abs', 'all', 'any', 'bool', 'chr', 'dict', 'enumerate', 'filter',
  'float', 'int', 'isinstance', 'len', 'list', 'map', 'max', 'min',
  'ord', 'pow', 'print', 'range', 'reversed', 'round', 'set', 'sorted',
  'str', 'sum', 'tuple', 'type', 'zip', 'List', 'Dict', 'Tuple', 'Set',
  'Optional', 'Any', 'Union', 'Callable',
]);

type TokenKind = 'text' | 'comment' | 'string' | 'number' | 'decorator' | 'identifier';

interface HighlightToken {
  text: string;
  kind: TokenKind;
}

interface ScanResult {
  tokens: HighlightToken[];
  openDocstring: boolean;
}

function isIdentifierStart(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;
}

function isIdentifierPart(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return isIdentifierStart(ch) || (code >= 48 && code <= 57);
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

/**
 * Tek satırlık Python kodunu geri izlemeye (ReDoS) açık düzenli ifadeler
 * kullanmadan tarar. Docstring'in bir sonraki satırda devam edip etmediğini
 * de döndürür.
 */
function scanPythonLine(line: string): ScanResult {
  const tokens: HighlightToken[] = [];
  let openDocstring = false;
  let i = 0;
  let textStart = 0;

  const flushText = (end: number): void => {
    if (end > textStart) {
      tokens.push({ text: line.slice(textStart, end), kind: 'text' });
    }
  };

  while (i < line.length) {
    const ch = line[i];

    // Yorum: satırın geri kalanı
    if (ch === '#') {
      flushText(i);
      tokens.push({ text: line.slice(i), kind: 'comment' });
      return { tokens, openDocstring };
    }

    // Metin dizeleri (tek/çift/üçlü tırnak)
    if (ch === '"' || ch === "'") {
      const triple = line.slice(i, i + 3);
      const isTriple = triple === '"""' || triple === "'''";
      let end = i + (isTriple ? 3 : 1);

      if (isTriple) {
        const close = line.indexOf(triple, end);
        if (close === -1) {
          end = line.length;
          openDocstring = true;
        } else {
          end = close + 3;
        }
      } else {
        while (end < line.length) {
          if (line[end] === '\\') {
            end += 2;
            continue;
          }
          if (line[end] === ch) {
            end += 1;
            break;
          }
          end += 1;
        }
      }

      flushText(i);
      tokens.push({ text: line.slice(i, end), kind: 'string' });
      i = end;
      textStart = i;
      continue;
    }

    // Dekoratör: @decorator
    if (ch === '@' && i + 1 < line.length && isIdentifierStart(line[i + 1])) {
      flushText(i);
      let end = i + 2;
      while (end < line.length && isIdentifierPart(line[end])) {
        end += 1;
      }
      tokens.push({ text: line.slice(i, end), kind: 'decorator' });
      i = end;
      textStart = i;
      continue;
    }

    // Sayı: 42 veya 3.14
    if (isDigit(ch)) {
      flushText(i);
      let end = i + 1;
      while (end < line.length && isDigit(line[end])) {
        end += 1;
      }
      if (line[end] === '.' && isDigit(line[end + 1] ?? '')) {
        end += 1;
        while (end < line.length && isDigit(line[end])) {
          end += 1;
        }
      }
      tokens.push({ text: line.slice(i, end), kind: 'number' });
      i = end;
      textStart = i;
      continue;
    }

    // Tanımlayıcı / anahtar kelime
    if (isIdentifierStart(ch)) {
      flushText(i);
      let end = i + 1;
      while (end < line.length && isIdentifierPart(line[end])) {
        end += 1;
      }
      tokens.push({ text: line.slice(i, end), kind: 'identifier' });
      i = end;
      textStart = i;
      continue;
    }

    i += 1;
  }

  flushText(line.length);
  return { tokens, openDocstring };
}

function highlightPythonLine(line: string, inDocstring: boolean): {
  nodes: React.ReactNode[];
  nextInDocstring: boolean;
} {
  if (!line) {
    return { nodes: [' '], nextInDocstring: inDocstring };
  }

  const tripleMatches = line.match(/"""|'''/g);
  const tripleCount = tripleMatches ? tripleMatches.length : 0;

  if (inDocstring) {
    const nextState = tripleCount % 2 === 1 ? false : true;
    return {
      nodes: [
        <span key="doc" style={{ color: 'var(--syn-comment)' }} className="italic">
          {line}
        </span>,
      ],
      nextInDocstring: nextState,
    };
  }

  const trimmed = line.trim();
  if ((trimmed.startsWith('"""') || trimmed.startsWith("'''")) && tripleCount === 1) {
    return {
      nodes: [
        <span key="doc-open" style={{ color: 'var(--syn-comment)' }} className="italic">
          {line}
        </span>,
      ],
      nextInDocstring: true,
    };
  }

  if ((trimmed.startsWith('"""') || trimmed.startsWith("'''")) && tripleCount >= 2) {
    return {
      nodes: [
        <span key="doc-single" style={{ color: 'var(--syn-comment)' }} className="italic">
          {line}
        </span>,
      ],
      nextInDocstring: false,
    };
  }

  const nodes: React.ReactNode[] = [];
  let prevWord = '';
  const { tokens, openDocstring } = scanPythonLine(line);

  tokens.forEach((token, index) => {
    const key = `${index}-${token.kind}`;

    if (token.kind === 'comment') {
      nodes.push(
        <span key={key} style={{ color: 'var(--syn-comment)' }} className="italic">
          {token.text}
        </span>
      );
      return;
    }

    if (token.kind === 'string') {
      nodes.push(
        <span key={key} style={{ color: 'var(--syn-string)' }}>
          {token.text}
        </span>
      );
      return;
    }

    if (token.kind === 'number' || token.kind === 'decorator') {
      nodes.push(
        <span key={key} style={{ color: 'var(--syn-number)' }}>
          {token.text}
        </span>
      );
      return;
    }

    if (token.kind === 'text') {
      nodes.push(token.text);
      return;
    }

    if (PYTHON_KEYWORDS.has(token.text)) {
      const isLiteral = token.text === 'True' || token.text === 'False' || token.text === 'None';
      nodes.push(
        <span
          key={key}
          style={{ color: isLiteral ? 'var(--syn-number)' : 'var(--syn-keyword)' }}
          className={isLiteral ? undefined : 'font-medium'}
        >
          {token.text}
        </span>
      );
      prevWord = token.text;
      return;
    }

    if (prevWord === 'def' || prevWord === 'class') {
      nodes.push(
        <span key={key} style={{ color: 'var(--syn-func)' }} className="font-medium">
          {token.text}
        </span>
      );
      prevWord = '';
      return;
    }

    if (PYTHON_BUILTINS.has(token.text)) {
      nodes.push(
        <span key={key} style={{ color: 'var(--syn-builtin)' }}>
          {token.text}
        </span>
      );
      prevWord = '';
      return;
    }

    nodes.push(token.text);
    prevWord = '';
  });

  return { nodes, nextInDocstring: openDocstring };
}

export function highlightPythonCode(code: string): React.ReactNode[][] {
  const rawLines = code.split('\n');
  const result: React.ReactNode[][] = [];
  let inDocstring = false;
  for (const line of rawLines) {
    const { nodes, nextInDocstring } = highlightPythonLine(line, inDocstring);
    inDocstring = nextInDocstring;
    result.push(nodes);
  }
  return result;
}
