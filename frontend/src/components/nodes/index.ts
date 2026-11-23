import { EntryNode } from './EntryNode';
import { DecisionNode } from './DecisionNode';
import { StatementNode } from './StatementNode';
import { LoopNode } from './LoopNode';
import { ReturnNode } from './ReturnNode';
import { AstNode } from './AstNode';

export const nodeTypes = {
  entry: EntryNode,
  decision: DecisionNode,
  statement: StatementNode,
  loop: LoopNode,
  return: ReturnNode,
  exit: ReturnNode,
  ast: AstNode,
};
