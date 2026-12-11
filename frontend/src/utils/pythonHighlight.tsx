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

const TOKEN_REGEX =
  /(#.*$|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@[a-zA-Z_]\w*|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_]\w*\b)/gm;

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
  let lastIndex = 0;
  let prevWord = '';
  let match: RegExpExecArray | null;
  TOKEN_REGEX.lastIndex = 0;

  while ((match = TOKEN_REGEX.exec(line)) !== null) {
    const token = match[0];
    const start = match.index;

    if (start > lastIndex) {
      nodes.push(line.slice(lastIndex, start));
    }

    if (token.startsWith('#')) {
      nodes.push(
        <span key={start} style={{ color: 'var(--syn-comment)' }} className="italic">
          {token}
        </span>
      );
    } else if (token.startsWith('"') || token.startsWith("'")) {
      nodes.push(
        <span key={start} style={{ color: 'var(--syn-string)' }}>
          {token}
        </span>
      );
    } else if (token.startsWith('@')) {
      nodes.push(
        <span key={start} style={{ color: 'var(--syn-number)' }}>
          {token}
        </span>
      );
    } else if (/^\d/.test(token)) {
      nodes.push(
        <span key={start} style={{ color: 'var(--syn-number)' }}>
          {token}
        </span>
      );
    } else if (PYTHON_KEYWORDS.has(token)) {
      const isLiteral = token === 'True' || token === 'False' || token === 'None';
      nodes.push(
        <span
          key={start}
          style={{ color: isLiteral ? 'var(--syn-number)' : 'var(--syn-keyword)' }}
          className={isLiteral ? undefined : 'font-medium'}
        >
          {token}
        </span>
      );
      prevWord = token;
    } else if (prevWord === 'def' || prevWord === 'class') {
      nodes.push(
        <span key={start} style={{ color: 'var(--syn-func)' }} className="font-medium">
          {token}
        </span>
      );
      prevWord = '';
    } else if (PYTHON_BUILTINS.has(token)) {
      nodes.push(
        <span key={start} style={{ color: 'var(--syn-builtin)' }}>
          {token}
        </span>
      );
      prevWord = '';
    } else {
      nodes.push(token);
      prevWord = '';
    }

    lastIndex = start + token.length;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }

  return { nodes, nextInDocstring: false };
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
