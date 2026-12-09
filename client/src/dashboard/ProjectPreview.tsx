import { useEffect, useMemo, useState } from 'react';
import TemplatePreview from '../editor/TemplatePreview';
import type { Node } from '../editor/types';
import { starterTree } from './starterTemplates';
import type { CatalogItem } from './starterTemplates';
import { loadStructure } from './previewStore';
import { ProjectThumb } from './ui';

export function ProjectPreview({ id, version, ratio = 0.6 }: { id: number; version: string; ratio?: number }) {
  const [node, setNode] = useState<Node | null>(null);
  useEffect(() => {
    let alive = true;
    loadStructure(id, version).then((n) => { if (alive) setNode(n); });
    return () => { alive = false; };
  }, [id, version]);
  const valid = node && typeof node === 'object' && 'type' in node;
  return valid ? <TemplatePreview structure={node} ratio={ratio} /> : <ProjectThumb id={id} />;
}

export function CatalogPreview({ t, ratio = 0.6 }: { t: CatalogItem; ratio?: number }) {
  const structure = useMemo<Node>(() => t.structure ?? starterTree(t.name, t.desc, t.tone), [t]);
  return <TemplatePreview structure={structure} ratio={ratio} />;
}