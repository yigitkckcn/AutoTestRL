import axios from 'axios';
import type { Task, GraphMode, GraphData } from '../types';
import localTasks from '../data/tasks.json';
import { generateCFG, generateAST } from './graphParser';
import { applyDagreLayout } from './dagreLayout';

const api = axios.create({
  baseURL: '',
  timeout: 5000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await api.get('/api/health', { timeout: 1500 });
    return res.status === 200;
  } catch {
    return false;
  }
}

export async function getTasks(): Promise<Task[]> {
  try {
    const response = await api.get<Task[]>('/api/tasks');
    if (Array.isArray(response.data) && response.data.length > 0) {
      return response.data;
    }
  } catch {
    // Graceful fallback to bundled dataset
  }
  return localTasks as Task[];
}

export async function getTaskById(taskId: string): Promise<Task | null> {
  try {
    const response = await api.get<Task>(`/api/tasks/${encodeURIComponent(taskId)}`);
    if (response.data) {
      return response.data;
    }
  } catch {
    // Fallback to local tasks
  }

  const found = (localTasks as Task[]).find((t) => t.task_id === taskId);
  return found || null;
}

export async function analyzeCode(
  code: string,
  mode: GraphMode,
  direction: 'TB' | 'LR' = 'TB'
): Promise<GraphData> {
  try {
    const response = await api.post<GraphData>('/api/graph/analyze', {
      code,
      mode,
      direction,
    });
    if (response.data && response.data.nodes && response.data.edges) {
      return applyDagreLayout(response.data, direction);
    }
  } catch {
    // Graceful fallback to client-side graph generator
  }

  // Client-side parser
  const parsed = mode === 'cfg' ? generateCFG(code) : generateAST(code);
  return applyDagreLayout(parsed, direction);
}
