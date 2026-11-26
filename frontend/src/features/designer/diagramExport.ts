import { toPng, toSvg, toBlob } from 'html-to-image';

export const exportDiagramAsPng = async (
  containerElement: HTMLElement,
  filename = 'automaton_diagram.png',
  isDark = false
) => {
  try {
    const dataUrl = await toPng(containerElement, {
      backgroundColor: isDark ? '#0f172a' : '#ffffff',
      pixelRatio: 2.5, // Crisp high-DPI export for assignments/reports
      filter: (domNode: HTMLElement) => {
        if (!domNode.classList) return true;
        // Omit controls, minimap, and overlay buttons from the exported image
        if (
          domNode.classList.contains('react-flow__controls') ||
          domNode.classList.contains('react-flow__minimap') ||
          domNode.classList.contains('react-flow__panel') ||
          domNode.classList.contains('diagram-export-ignore')
        ) {
          return false;
        }
        return true;
      },
    });

    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
    return true;
  } catch (err) {
    console.error('Failed to export PNG:', err);
    throw err;
  }
};

export const exportDiagramAsSvg = async (
  containerElement: HTMLElement,
  filename = 'automaton_diagram.svg',
  isDark = false
) => {
  try {
    const dataUrl = await toSvg(containerElement, {
      backgroundColor: isDark ? '#0f172a' : '#ffffff',
      filter: (domNode: HTMLElement) => {
        if (!domNode.classList) return true;
        if (
          domNode.classList.contains('react-flow__controls') ||
          domNode.classList.contains('react-flow__minimap') ||
          domNode.classList.contains('react-flow__panel') ||
          domNode.classList.contains('diagram-export-ignore')
        ) {
          return false;
        }
        return true;
      },
    });

    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
    return true;
  } catch (err) {
    console.error('Failed to export SVG:', err);
    throw err;
  }
};

export const copyDiagramToClipboard = async (
  containerElement: HTMLElement,
  isDark = false
) => {
  try {
    const blob = await toBlob(containerElement, {
      backgroundColor: isDark ? '#0f172a' : '#ffffff',
      pixelRatio: 2,
      filter: (domNode: HTMLElement) => {
        if (!domNode.classList) return true;
        if (
          domNode.classList.contains('react-flow__controls') ||
          domNode.classList.contains('react-flow__minimap') ||
          domNode.classList.contains('react-flow__panel') ||
          domNode.classList.contains('diagram-export-ignore')
        ) {
          return false;
        }
        return true;
      },
    });

    if (blob && navigator.clipboard && (window as any).ClipboardItem) {
      const item = new ClipboardItem({ 'image/png': blob });
      await navigator.clipboard.write([item]);
      return true;
    }
    return false;
  } catch (err) {
    console.error('Failed to copy diagram to clipboard:', err);
    throw err;
  }
};
