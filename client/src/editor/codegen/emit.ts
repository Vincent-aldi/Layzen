import type { Node } from '../types';
import { generateIR, irToHtml, RESET, type IRNode } from '../generator';
import { fontFaceCss, fontImports, fontLinks, usedValues, type CustomFont } from '../fonts';
import { writeJs, writeMarkup } from './markup';
import { minifyCss } from '../minifyCss';
import type { CodeFile, CodeOptions, Emitted, FileLang, TargetId } from './types';

export interface Parts {
  tree: IRNode | null;
  rules: string; // aturan CSS elemen (termasuk @media)
  faces: string; // @font-face untuk font unggahan
  head: string; // <link> Google Fonts
  imports: string; // @import Google Fonts untuk berkas CSS
  minify?: boolean; // minifikasi CSS (diatur admin: Pengaturan > Pembersihan Otomatis CSS)
}

export function buildParts(
  design: Node,
  fonts: CustomFont[],
  opts: Pick<CodeOptions, 'readableClasses'> & { minify?: boolean },
): Parts {
  const { tree, css } = generateIR(design, { classNames: opts.readableClasses ? 'readable' : 'id' });
  return {
    tree,
    rules: css,
    faces: fontFaceCss(fonts, usedValues(design)),
    head: fontLinks(design, fonts),
    imports: fontImports(design, fonts),
    minify: opts.minify,
  };
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// CSS lengkap. `withImports`: sertakan @import Google Fonts (untuk target yang tidak punya <head> sendiri).
function cssText(p: Parts, withImports: boolean): string {
  const css = [withImports ? p.imports : '', p.faces, RESET, p.rules].filter(Boolean).join('\n\n') + '\n';
  return p.minify ? minifyCss(css) : css;
}

const file = (path: string, content: string, lang: FileLang): CodeFile => ({
  path,
  content: content.endsWith('\n') ? content : content + '\n',
  lang,
});

/* ---------- Pisah jadi komponen ---------- */

interface Split {
  root: IRNode | null;
  comps: { name: string; node: IRNode }[];
}

function pascal(name: string | undefined, fallback: string): string {
  const words = String(name ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  const joined = words.map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  return /^[A-Za-z]/.test(joined) ? joined : fallback + joined;
}

function splitTree(tree: IRNode | null): Split {
  if (!tree || tree.kind !== 'el' || !tree.children.length) return { root: tree, comps: [] };
  const taken = new Set<string>(['App', 'Image', 'Page']);
  const comps: Split['comps'] = [];
  const children = tree.children.map((child, i) => {
    let name = pascal(child.name, 'Bagian');
    if (name === 'Bagian') name = `Bagian${i + 1}`;
    const base = name;
    for (let n = 2; taken.has(name); n++) name = `${base}${n}`;
    taken.add(name);
    comps.push({ name, node: child });
    return { kind: 'ref', tag: '', cls: '', ref: name, children: [] } as IRNode;
  });
  return { root: { ...tree, children }, comps };
}

const importLines = (comps: Split['comps'], line: (name: string) => string) =>
  comps.length ? comps.map((c) => line(c.name)).join('\n') + '\n' : '';

/* ---------- Pembuat per target ---------- */

function emitHtml(p: Parts, o: CodeOptions): Emitted {
  const body = irToHtml(p.tree);
  const title = escapeHtml(o.title);
  const doc = (style: string, bodyHtml: string) => `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
${p.head ? p.head + '\n' : ''}${style}
</head>
<body>
${bodyHtml}
</body>
</html>`;

  let files: CodeFile[];
  if (o.htmlMode === 'single') {
    files = [file('index.html', doc(`<style>\n${cssText(p, false).trimEnd()}\n</style>`, body), 'html')];
  } else if (o.htmlMode === 'fragment') {
    files = [file('body.html', p.head ? `${p.head}\n\n${body}` : body, 'html'), file('style.css', cssText(p, false), 'css')];
  } else {
    files = [
      file('index.html', doc('<link rel="stylesheet" href="style.css" />', body), 'html'),
      file('style.css', cssText(p, false), 'css'),
    ];
  }
  return { files, assetRoot: '', assetUrl: '' };
}

function emitJavaScript(p: Parts, o: CodeOptions): Emitted {
  const build = p.tree ? writeJs(p.tree, 1).trimStart() : "document.createElement('div')";
  const js = `// Dibuat oleh Layzen. Fungsi h() membuat elemen, icon() menyisipkan SVG.
(function () {
  function h(tag, className, attrs, children) {
    var el = document.createElement(tag);
    el.className = className;
    if (attrs) for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (children !== undefined) el.append.apply(el, [].concat(children));
    return el;
  }

  function icon(className, markup) {
    var el = document.createElement('span');
    el.className = className;
    el.innerHTML = markup;
    return el;
  }

  var page = ${build};

  document.getElementById('app').append(page);
})();`;
  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(o.title)}</title>
${p.head ? p.head + '\n' : ''}<link rel="stylesheet" href="style.css" />
</head>
<body>
<div id="app"></div>
<script src="main.js" defer></script>
</body>
</html>`;
  return {
    files: [file('index.html', html, 'html'), file('main.js', js, 'js'), file('style.css', cssText(p, false), 'css')],
    assetRoot: '',
    assetUrl: '',
  };
}

function emitTypeScript(p: Parts, o: CodeOptions): Emitted {
  const build = p.tree ? writeJs(p.tree, 0) : "document.createElement('div')";
  const ts = `import './style.css';

// Dibuat oleh Layzen. Fungsi h() membuat elemen, icon() menyisipkan SVG.
type Child = Node | string;

function h(
  tag: string,
  className: string,
  attrs?: Record<string, string> | null,
  children?: Child | Child[],
): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  if (attrs) for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (children !== undefined) el.append(...([] as Child[]).concat(children));
  return el;
}

function icon(className: string, markup: string): HTMLElement {
  const el = document.createElement('span');
  el.className = className;
  el.innerHTML = markup;
  return el;
}

const page = ${build};

document.getElementById('app')!.append(page);`;
  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(o.title)}</title>
${p.head ? p.head + '\n' : ''}</head>
<body>
<div id="app"></div>
<script type="module" src="/src/main.ts"></script>
</body>
</html>`;
  return {
    files: [file('index.html', html, 'html'), file('src/main.ts', ts, 'ts'), file('src/style.css', cssText(p, false), 'css')],
    assetRoot: 'public/',
    assetUrl: '/',
  };
}

function emitReact(p: Parts, o: CodeOptions): Emitted {
  const x = o.typescript ? 'tsx' : 'jsx';
  const { root, comps } = o.split ? splitTree(p.tree) : { root: p.tree, comps: [] };
  const comp = (name: string, node: IRNode | null) =>
    `export default function ${name}() {\n  return (\n${node ? writeMarkup(node, 'jsx', 2) : '    <></>'}\n  );\n}`;

  const files: CodeFile[] = [
    file(
      `src/App.${x}`,
      `import './layzen.css';\n${importLines(comps, (n) => `import ${n} from './components/${n}';`)}\n${comp('App', root)}`,
      x,
    ),
    file('src/layzen.css', cssText(p, true), 'css'),
    ...comps.map((c) => file(`src/components/${c.name}.${x}`, comp(c.name, c.node), x)),
  ];
  return { files, assetRoot: 'public/', assetUrl: '/' };
}

function emitNext(p: Parts, o: CodeOptions): Emitted {
  const x = o.typescript ? 'tsx' : 'jsx';
  const { root, comps } = o.split ? splitTree(p.tree) : { root: p.tree, comps: [] };
  const lint = '/* eslint-disable @next/next/no-img-element */\n';
  const comp = (name: string, node: IRNode | null) =>
    `export default function ${name}() {\n  return (\n${node ? writeMarkup(node, 'jsx', 2) : '    <></>'}\n  );\n}`;

  const page = `${importLines(comps, (n) => `import ${n} from './components/${n}';`)}${comps.length ? '\n' : ''}${comp('Home', root)}`;
  const files: CodeFile[] = [
    // Halaman tanpa <img> langsung (semua gambar ada di komponen) tidak perlu komentar lint
    file(`app/page.${x}`, page.includes("<img") ? `${lint}\n${page}` : page, x),
    file('app/globals.css', cssText(p, true), 'css'),
    ...comps.map((c) => {
      const body = comp(c.name, c.node);
      return file(`app/components/${c.name}.${x}`, body.includes('<img') ? `${lint}\n${body}` : body, x);
    }),
  ];
  return { files, assetRoot: 'public/', assetUrl: '/' };
}

function emitVue(p: Parts, o: CodeOptions, nuxt: boolean): Emitted {
  const dir = nuxt ? 'app' : 'src';
  const { root, comps } = o.split ? splitTree(p.tree) : { root: p.tree, comps: [] };
  const tpl = (node: IRNode | null) => `<template>\n${node ? writeMarkup(node, 'vue', 1) : '  <div></div>'}\n</template>`;
  const lang = o.typescript ? ' lang="ts"' : '';
  // Nuxt memuat komponen dari folder components/ secara otomatis, Vue biasa perlu import manual
  const script =
    comps.length && !nuxt
      ? `<script setup${lang}>\n${importLines(comps, (n) => `import ${n} from './components/${n}.vue';`)}</script>\n\n`
      : '';
  const style = `\n\n<style>\n${cssText(p, true).trimEnd()}\n</style>`;
  const name = nuxt ? 'app.vue' : 'App.vue';

  const files: CodeFile[] = [
    file(`${dir}/${name}`, `${script}${tpl(root)}${style}`, 'vue'),
    ...comps.map((c) => file(`${dir}/components/${c.name}.vue`, tpl(c.node), 'vue')),
  ];
  return { files, assetRoot: 'public/', assetUrl: '/' };
}

function emitSvelte(p: Parts, o: CodeOptions): Emitted {
  const { root, comps } = o.split ? splitTree(p.tree) : { root: p.tree, comps: [] };
  const lang = o.typescript ? ' lang="ts"' : '';
  const script =
    `<script${lang}>\n  import '$lib/layzen.css';\n` +
    comps.map((c) => `  import ${c.name} from '$lib/components/${c.name}.svelte';\n`).join('') +
    `</script>\n\n`;
  const files: CodeFile[] = [
    file('src/routes/+page.svelte', `${script}${root ? writeMarkup(root, 'svelte', 0) : '<div></div>'}`, 'svelte'),
    file('src/lib/layzen.css', cssText(p, true), 'css'),
    ...comps.map((c) => file(`src/lib/components/${c.name}.svelte`, writeMarkup(c.node, 'svelte', 0), 'svelte')),
  ];
  return { files, assetRoot: 'static/', assetUrl: '/' };
}

function emitAstro(p: Parts, o: CodeOptions): Emitted {
  const { root, comps } = o.split ? splitTree(p.tree) : { root: p.tree, comps: [] };
  const front =
    `---\nimport '../styles/layzen.css';\n` +
    comps.map((c) => `import ${c.name} from '../components/${c.name}.astro';\n`).join('') +
    `---\n\n`;
  const page = `${front}<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(o.title)}</title>
${p.head ? p.head.split('\n').map((l) => '    ' + l).join('\n') + '\n' : ''}  </head>
  <body>
${root ? writeMarkup(root, 'astro', 2) : ''}
  </body>
</html>`;
  const files: CodeFile[] = [
    file('src/pages/index.astro', page, 'astro'),
    file('src/styles/layzen.css', cssText(p, false), 'css'),
    ...comps.map((c) => file(`src/components/${c.name}.astro`, writeMarkup(c.node, 'astro', 0), 'astro')),
  ];
  return { files, assetRoot: 'public/', assetUrl: '/' };
}

function emitAngular(p: Parts): Emitted {
  const ts = `import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {}`;
  const files: CodeFile[] = [
    file('src/app/app.ts', ts, 'ts'),
    file('src/app/app.html', p.tree ? writeMarkup(p.tree, 'angular', 0) : '<div></div>', 'html'),
    file('src/styles.css', cssText(p, true), 'css'),
  ];
  return { files, assetRoot: 'public/', assetUrl: '/' };
}

export function emit(target: TargetId, p: Parts, o: CodeOptions): Emitted {
  switch (target) {
    case 'html': return emitHtml(p, o);
    case 'javascript': return emitJavaScript(p, o);
    case 'typescript': return emitTypeScript(p, o);
    case 'react': return emitReact(p, o);
    case 'next': return emitNext(p, o);
    case 'vue': return emitVue(p, o, false);
    case 'nuxt': return emitVue(p, o, true);
    case 'svelte': return emitSvelte(p, o);
    case 'astro': return emitAstro(p, o);
    case 'angular': return emitAngular(p);
  }
}

