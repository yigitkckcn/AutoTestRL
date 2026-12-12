import type { GraphData, GraphMetrics, GraphNodeData, GraphEdgeData } from '../types';

interface CodeLine {
  lineNum: number;
  text: string;
  indent: number;
  trimmed: string;
}

// Clean and tokenize lines with line numbers and indentation
function prepareLines(code: string): CodeLine[] {
  const rawLines = code.split('\n');
  const result: CodeLine[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    // Calculate indentation in spaces (tabs count as 4 spaces)
    let indent = 0;
    for (const char of raw) {
      if (char === ' ') indent += 1;
      else if (char === '\t') indent += 4;
      else break;
    }
    const trimmed = raw.trim();
    result.push({
      lineNum: i + 1,
      text: raw,
      indent,
      trimmed,
    });
  }

  return result;
}

function isIdentifier(text: string): boolean {
  if (text.length === 0) return false;

  const first = text.charCodeAt(0);
  const firstOk =
    (first >= 65 && first <= 90) ||
    (first >= 97 && first <= 122) ||
    first === 95;
  if (!firstOk) return false;

  for (let i = 1; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const ok =
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57) ||
      code === 95;
    if (!ok) return false;
  }
  return true;
}

interface FunctionSignature {
  name: string;
  args: string;
  returnType: string;
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t';
}

/**
 * `def name(args) -> return:` satırını düzenli ifade kullanmadan ayrıştırır.
 * Geri izlemeye (backtracking) dayalı süper doğrusal regex'leri önler.
 */
function parseFunctionSignature(trimmed: string): FunctionSignature | null {
  if (!trimmed.startsWith('def')) return null;
  if (trimmed.length > 3 && !isWhitespace(trimmed[3])) return null;

  let nameStart = 3;
  while (nameStart < trimmed.length && isWhitespace(trimmed[nameStart])) {
    nameStart += 1;
  }

  const openParen = trimmed.indexOf('(', nameStart);
  if (openParen === -1) return null;

  const name = trimmed.slice(nameStart, openParen).trim();
  if (!isIdentifier(name)) return null;

  let depth = 0;
  let closeParen = -1;
  for (let i = openParen; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        closeParen = i;
        break;
      }
    }
  }
  if (closeParen === -1) return null;

  const args = trimmed.slice(openParen + 1, closeParen);

  let returnType = '';
  const rest = trimmed.slice(closeParen + 1);
  const arrowIndex = rest.indexOf('->');
  if (arrowIndex !== -1) {
    const colonIndex = rest.indexOf(':', arrowIndex + 2);
    if (colonIndex !== -1) {
      returnType = rest.slice(arrowIndex + 2, colonIndex).trim();
    }
  }

  return { name, args, returnType };
}

/**
 * Parses Python code to generate a Control Flow Graph (CFG)
 */
export function generateCFG(code: string): GraphData {
  const lines = prepareLines(code);

  interface Block {
    id: string;
    type: 'entry' | 'decision' | 'loop' | 'statement' | 'return' | 'exit';
    label: string;
    code: string;
    lineStart: number;
    lineEnd: number;
    statements: string[];
    condition?: string;
    indent: number;
  }

  const blocks: Block[] = [];
  interface RawEdge {
    source: string;
    target: string;
    branchType: 'true' | 'false' | 'normal' | 'loop';
    label?: string;
  }
  const edges: RawEdge[] = [];

  // Filter out blank lines and top-level docstrings for execution flow
  const meaningfulLines: CodeLine[] = [];
  let inDocstring = false;
  let docstringQuote = '';

  for (const line of lines) {
    const t = line.trimmed;
    if (!inDocstring) {
      if (t.startsWith('"""') || t.startsWith("'''")) {
        const quote = t.slice(0, 3);
        if (t.length > 3 && t.slice(3).includes(quote)) {
          // single-line docstring
          continue;
        }
        inDocstring = true;
        docstringQuote = quote;
        continue;
      }
      if (t.startsWith('#') || t === '') {
        continue;
      }
      meaningfulLines.push(line);
    } else {
      if (t.includes(docstringQuote)) {
        inDocstring = false;
      }
    }
  }

  if (meaningfulLines.length === 0) {
    meaningfulLines.push({
      lineNum: 1,
      text: '# Empty code',
      indent: 0,
      trimmed: '# Empty code',
    });
  }

  let blockCounter = 1;
  const getNextId = (prefix: string) => `${prefix}_${blockCounter++}`;

  // Stack of loop contexts: { loopId, endTargetId? }
  const loopStack: { loopId: string; indent: number }[] = [];

  let currentStatements: CodeLine[] = [];

  const flushStatements = (indent: number) => {
    if (currentStatements.length === 0) return null;
    const start = currentStatements[0].lineNum;
    const end = currentStatements[currentStatements.length - 1].lineNum;
    const codeSnippet = currentStatements.map((l) => l.trimmed).join('\n');
    const id = getNextId('stmt');
    const block: Block = {
      id,
      type: 'statement',
      label: `İşlem Bloğu (${currentStatements.length} komut)`,
      code: codeSnippet,
      lineStart: start,
      lineEnd: end,
      statements: currentStatements.map((l) => l.trimmed),
      indent,
    };
    blocks.push(block);
    currentStatements = [];
    return id;
  };

  // First pass: identify blocks
  let i = 0;
  while (i < meaningfulLines.length) {
    const line = meaningfulLines[i];
    const t = line.trimmed;

    if (t.startsWith('def ')) {
      // Function entry
      flushStatements(line.indent);
      const signature = parseFunctionSignature(t);
      const fnName = signature ? signature.name : 'function';
      const fnArgs = signature ? signature.args : '';
      const fnReturn = signature ? signature.returnType : '';

      blocks.push({
        id: getNextId('entry'),
        type: 'entry',
        label: `Giriş: ${fnName}()`,
        code: line.text.trim(),
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        statements: [line.trimmed],
        condition: fnArgs ? `Parametreler: ${fnArgs}` : (fnReturn ? `Dönüş: ${fnReturn}` : undefined),
        indent: line.indent,
      });
      i++;
    } else if (t.startsWith('for ') || t.startsWith('while ')) {
      flushStatements(line.indent);
      const isFor = t.startsWith('for ');
      const condition = isFor
        ? t.replace(/^for\s+/, '').replace(/:$/, '')
        : t.replace(/^while\s+/, '').replace(/:$/, '');

      blocks.push({
        id: getNextId('loop'),
        type: 'loop',
        label: isFor ? `Döngü (For): ${condition}` : `Döngü (While): ${condition}`,
        code: line.text.trim(),
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        statements: [line.trimmed],
        condition,
        indent: line.indent,
      });
      i++;
    } else if (t.startsWith('if ') || t.startsWith('elif ')) {
      flushStatements(line.indent);
      const isElif = t.startsWith('elif ');
      const condition = isElif
        ? t.replace(/^elif\s+/, '').replace(/:$/, '')
        : t.replace(/^if\s+/, '').replace(/:$/, '');

      blocks.push({
        id: getNextId('decision'),
        type: 'decision',
        label: isElif ? `Alternatif Karar (elif): ${condition}` : `Karar (if): ${condition}`,
        code: line.text.trim(),
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        statements: [line.trimmed],
        condition,
        indent: line.indent,
      });
      i++;
    } else if (t.startsWith('else:')) {
      flushStatements(line.indent);
      // else: is a transition marker, we can keep it as part of control flow
      i++;
    } else if (t.startsWith('return ') || t === 'return') {
      flushStatements(line.indent);
      const val = t.replace(/^return\s*/, '') || 'None';
      blocks.push({
        id: getNextId('return'),
        type: 'return',
        label: `Dönüş: ${val}`,
        code: line.text.trim(),
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        statements: [line.trimmed],
        condition: `return ${val}`,
        indent: line.indent,
      });
      i++;
    } else {
      currentStatements.push(line);
      i++;
    }
  }

  flushStatements(0);

  // Add exit node
  const exitNodeId = 'exit_end';
  blocks.push({
    id: exitNodeId,
    type: 'exit',
    label: 'Çıkış / Bitiş (Exit)',
    code: '# Program sonu',
    lineStart: lines[lines.length - 1]?.lineNum || 1,
    lineEnd: lines[lines.length - 1]?.lineNum || 1,
    statements: ['# Function exit'],
    indent: 0,
  });

  // Second pass: connect edges based on indentation & semantics
  for (let idx = 0; idx < blocks.length - 1; idx++) {
    const cur = blocks[idx];
    const next = blocks[idx + 1];

    if (cur.type === 'entry') {
      if (next) {
        edges.push({
          source: cur.id,
          target: next.id,
          branchType: 'normal',
          label: 'Başlat',
        });
      }
    } else if (cur.type === 'statement') {
      if (next && next.type !== 'exit') {
        edges.push({
          source: cur.id,
          target: next.id,
          branchType: 'normal',
        });
      } else if (next && next.type === 'exit') {
        edges.push({
          source: cur.id,
          target: exitNodeId,
          branchType: 'normal',
          label: 'Bitiş',
        });
      }
    } else if (cur.type === 'decision') {
      // True branch: to the immediately following block
      if (next) {
        edges.push({
          source: cur.id,
          target: next.id,
          branchType: 'true',
          label: 'Doğru (True)',
        });
      }

      // False branch: find the next block at same or lower indent
      let falseTargetId = exitNodeId;
      for (let j = idx + 1; j < blocks.length; j++) {
        const candidate = blocks[j];
        if (candidate.type === 'exit') {
          falseTargetId = exitNodeId;
          break;
        }
        if (candidate.indent <= cur.indent) {
          falseTargetId = candidate.id;
          break;
        }
      }

      // If next is already the target, point false to beyond it
      if (falseTargetId !== cur.id) {
        edges.push({
          source: cur.id,
          target: falseTargetId,
          branchType: 'false',
          label: 'Yanlış (False)',
        });
      }
    } else if (cur.type === 'loop') {
      // Push loop context
      loopStack.push({ loopId: cur.id, indent: cur.indent });

      // True branch: to body (next node)
      if (next) {
        edges.push({
          source: cur.id,
          target: next.id,
          branchType: 'true',
          label: 'Yineleme (İleri)',
        });
      }

      // False branch: when loop condition terminates
      let loopExitTargetId = exitNodeId;
      for (let j = idx + 1; j < blocks.length; j++) {
        const candidate = blocks[j];
        if (candidate.type === 'exit') {
          loopExitTargetId = exitNodeId;
          break;
        }
        if (candidate.indent <= cur.indent && candidate.id !== cur.id) {
          loopExitTargetId = candidate.id;
          break;
        }
      }

      edges.push({
        source: cur.id,
        target: loopExitTargetId,
        branchType: 'false',
        label: 'Döngü Sonu (False)',
      });

      // Find the last statement inside this loop body to add loop-back edge
      let lastBodyBlockId: string | null = null;
      for (let j = idx + 1; j < blocks.length; j++) {
        const b = blocks[j];
        if (b.type === 'exit') break;
        if (b.indent > cur.indent && b.type !== 'return') {
          lastBodyBlockId = b.id;
        } else if (b.indent <= cur.indent) {
          break;
        }
      }

      if (lastBodyBlockId && lastBodyBlockId !== cur.id) {
        edges.push({
          source: lastBodyBlockId,
          target: cur.id,
          branchType: 'loop',
          label: 'Geri Dönüş (Back-edge)',
        });
      }
    } else if (cur.type === 'return') {
      // Return leads directly to exit node
      edges.push({
        source: cur.id,
        target: exitNodeId,
        branchType: 'normal',
        label: 'Çıkış',
      });
    }
  }

  // Deduplicate edges (source + target + branchType)
  const uniqueEdges: RawEdge[] = [];
  const edgeSet = new Set<string>();

  for (const edge of edges) {
    if (edge.source === edge.target && edge.branchType !== 'loop') continue;
    const key = `${edge.source}->${edge.target}:${edge.branchType}`;
    if (!edgeSet.has(key)) {
      edgeSet.add(key);
      uniqueEdges.push(edge);
    }
  }

  // Calculate Cyclomatic Complexity:
  // V(G) = E - N + 2P where P = 1 (for single connected component)
  // or count of decision points + 1
  const decisionCount = blocks.filter(
    (b) => b.type === 'decision' || b.type === 'loop'
  ).length;

  const N = blocks.length;
  const E = uniqueEdges.length;
  const graphComplexity = Math.max(1, E - N + 2);
  const cyclomaticComplexity = Math.max(decisionCount + 1, graphComplexity);

  // Source lines count
  const sloc = lines.filter(
    (l) => l.trimmed.length > 0 && !l.trimmed.startsWith('#')
  ).length;

  const metrics: GraphMetrics = {
    cyclomaticComplexity,
    nodesCount: N,
    edgesCount: E,
    loc: lines.length,
    sloc,
    decisionCount: blocks.filter((b) => b.type === 'decision').length,
    loopCount: blocks.filter((b) => b.type === 'loop').length,
    functionCount: blocks.filter((b) => b.type === 'entry').length || 1,
  };

  const rfNodes = blocks.map((b) => {
    return {
      id: b.id,
      type: b.type,
      data: {
        label: b.label,
        nodeType: b.type,
        code: b.code,
        lineStart: b.lineStart,
        lineEnd: b.lineEnd,
        statements: b.statements,
        condition: b.condition,
        isExit: b.type === 'exit',
      } as GraphNodeData,
      position: { x: 0, y: 0 },
    };
  });

  const rfEdges = uniqueEdges.map((e, index) => {
    return {
      id: `e_${e.source}_${e.target}_${index}`,
      source: e.source,
      target: e.target,
      type: 'custom',
      label: e.label,
      data: {
        branchType: e.branchType,
        label: e.label,
      } as GraphEdgeData,
      animated: e.branchType === 'loop',
    };
  });

  return {
    nodes: rfNodes,
    edges: rfEdges,
    metrics,
  };
}

/**
 * Parses Python code to generate an Abstract Syntax Tree (AST) representation
 */
export function generateAST(code: string): GraphData {
  const lines = prepareLines(code);

  interface AstItem {
    id: string;
    label: string;
    astType: string;
    astValue?: string;
    code: string;
    lineStart: number;
    lineEnd: number;
    parentId?: string;
    depth: number;
  }

  const items: AstItem[] = [];
  let astCounter = 1;
  const getAstId = (type: string) => `ast_${type}_${astCounter++}`;

  // Root module
  const rootId = 'ast_module_0';
  items.push({
    id: rootId,
    label: 'Module (Modül)',
    astType: 'Module',
    astValue: 'python_script',
    code: code.slice(0, 100),
    lineStart: 1,
    lineEnd: lines.length,
    depth: 0,
  });

  let currentParentId = rootId;
  const parentStack: { id: string; indent: number; depth: number }[] = [
    { id: rootId, indent: -1, depth: 0 },
  ];

  for (const line of lines) {
    const t = line.trimmed;
    if (t === '' || t.startsWith('#')) continue;

    // Adjust stack based on indentation
    while (
      parentStack.length > 1 &&
      line.indent <= parentStack[parentStack.length - 1].indent
    ) {
      parentStack.pop();
    }
    currentParentId = parentStack[parentStack.length - 1].id;
    const currentDepth = parentStack[parentStack.length - 1].depth + 1;

    let createdId: string | null = null;

    if (t.startsWith('def ')) {
      const signature = parseFunctionSignature(t);
      const fnName = signature ? signature.name : 'func';
      const args = signature ? signature.args : '';

      createdId = getAstId('FunctionDef');
      items.push({
        id: createdId,
        label: `FunctionDef: ${fnName}`,
        astType: 'FunctionDef',
        astValue: fnName,
        code: t,
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        parentId: currentParentId,
        depth: currentDepth,
      });

      // Arguments sub-node
      if (args) {
        const argNodeId = getAstId('Arguments');
        items.push({
          id: argNodeId,
          label: `Arguments: (${args})`,
          astType: 'Arguments',
          astValue: args,
          code: args,
          lineStart: line.lineNum,
          lineEnd: line.lineNum,
          parentId: createdId,
          depth: currentDepth + 1,
        });
      }

      parentStack.push({ id: createdId, indent: line.indent, depth: currentDepth });
    } else if (t.startsWith('for ')) {
      createdId = getAstId('For');
      const condition = t.replace(/^for\s+/, '').replace(/:$/, '');
      items.push({
        id: createdId,
        label: `For Loop: ${condition}`,
        astType: 'For',
        astValue: condition,
        code: t,
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        parentId: currentParentId,
        depth: currentDepth,
      });
      parentStack.push({ id: createdId, indent: line.indent, depth: currentDepth });
    } else if (t.startsWith('while ')) {
      createdId = getAstId('While');
      const condition = t.replace(/^while\s+/, '').replace(/:$/, '');
      items.push({
        id: createdId,
        label: `While Loop: ${condition}`,
        astType: 'While',
        astValue: condition,
        code: t,
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        parentId: currentParentId,
        depth: currentDepth,
      });
      parentStack.push({ id: createdId, indent: line.indent, depth: currentDepth });
    } else if (t.startsWith('if ') || t.startsWith('elif ')) {
      const isElif = t.startsWith('elif ');
      createdId = getAstId(isElif ? 'Elif' : 'If');
      const condition = isElif
        ? t.replace(/^elif\s+/, '').replace(/:$/, '')
        : t.replace(/^if\s+/, '').replace(/:$/, '');

      items.push({
        id: createdId,
        label: `${isElif ? 'Elif' : 'If'} Condition: ${condition}`,
        astType: 'If',
        astValue: condition,
        code: t,
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        parentId: currentParentId,
        depth: currentDepth,
      });

      // Compare test expression node
      const testNodeId = getAstId('Compare');
      items.push({
        id: testNodeId,
        label: `Test (Compare): ${condition}`,
        astType: 'Compare',
        astValue: condition,
        code: condition,
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        parentId: createdId,
        depth: currentDepth + 1,
      });

      parentStack.push({ id: createdId, indent: line.indent, depth: currentDepth });
    } else if (t.startsWith('return ') || t === 'return') {
      createdId = getAstId('Return');
      const val = t.replace(/^return\s*/, '') || 'None';
      items.push({
        id: createdId,
        label: `Return: ${val}`,
        astType: 'Return',
        astValue: val,
        code: t,
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        parentId: currentParentId,
        depth: currentDepth,
      });
    } else if (t.includes('=') && !t.includes('==') && !t.includes('<=') && !t.includes('>=')) {
      createdId = getAstId('Assign');
      items.push({
        id: createdId,
        label: `Assign: ${t}`,
        astType: 'Assign',
        astValue: t,
        code: t,
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        parentId: currentParentId,
        depth: currentDepth,
      });
    } else {
      createdId = getAstId('Expr');
      items.push({
        id: createdId,
        label: `Expr / Statement: ${t.slice(0, 30)}`,
        astType: 'Expr',
        astValue: t,
        code: t,
        lineStart: line.lineNum,
        lineEnd: line.lineNum,
        parentId: currentParentId,
        depth: currentDepth,
      });
    }
  }

  const rfNodes = items.map((item) => ({
    id: item.id,
    type: 'ast',
    data: {
      label: item.label,
      nodeType: 'ast' as const,
      code: item.code,
      lineStart: item.lineStart,
      lineEnd: item.lineEnd,
      astType: item.astType,
      astValue: item.astValue,
      astDepth: item.depth,
    } as GraphNodeData,
    position: { x: 0, y: 0 },
  }));

  const rfEdges: GraphData['edges'] = [];
  for (const item of items) {
    if (item.parentId) {
      rfEdges.push({
        id: `e_${item.parentId}_${item.id}`,
        source: item.parentId,
        target: item.id,
        type: 'custom',
        label: item.astType,
        data: {
          branchType: 'normal',
          label: item.astType,
        },
      });
    }
  }

  const metrics: GraphMetrics = {
    cyclomaticComplexity: items.filter((i) => i.astType === 'If' || i.astType === 'For' || i.astType === 'While').length + 1,
    nodesCount: items.length,
    edgesCount: rfEdges.length,
    loc: lines.length,
    sloc: lines.filter((l) => l.trimmed.length > 0 && !l.trimmed.startsWith('#')).length,
    decisionCount: items.filter((i) => i.astType === 'If').length,
    loopCount: items.filter((i) => i.astType === 'For' || i.astType === 'While').length,
    functionCount: items.filter((i) => i.astType === 'FunctionDef').length || 1,
  };

  return {
    nodes: rfNodes,
    edges: rfEdges,
    metrics,
  };
}
