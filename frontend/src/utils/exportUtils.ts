import { toPng, toSvg } from 'html-to-image';
import type { GraphData } from '../types';

function downloadFile(blobUrl: string, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = blobUrl;
  link.click();
}

function getActiveCanvasBackground(): string {
  const val = getComputedStyle(document.documentElement)
    .getPropertyValue('--bg-canvas')
    .trim();
  return val || '#f2f5f9';
}

export async function exportAsPng(filename: string): Promise<boolean> {
  const container = document.querySelector('.react-flow__viewport') as HTMLElement;
  if (!container) return false;

  try {
    const dataUrl = await toPng(container, {
      backgroundColor: getActiveCanvasBackground(),
      pixelRatio: 2,
    });
    downloadFile(dataUrl, `${filename}.png`);
    return true;
  } catch (err) {
    console.error('PNG export failed:', err);
    return false;
  }
}

export async function exportAsSvg(filename: string): Promise<boolean> {
  const container = document.querySelector('.react-flow__viewport') as HTMLElement;
  if (!container) return false;

  try {
    const dataUrl = await toSvg(container, {
      backgroundColor: getActiveCanvasBackground(),
    });
    downloadFile(dataUrl, `${filename}.svg`);
    return true;
  } catch (err) {
    console.error('SVG export failed:', err);
    return false;
  }
}

export function exportAsJson(graphData: GraphData, filename: string) {
  const jsonStr = JSON.stringify(graphData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  downloadFile(url, `${filename}.json`);
  URL.revokeObjectURL(url);
}
