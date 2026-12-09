const TAGS = {
  container: 'div',
  navbar: 'nav',
  heading: 'h1',
  text: 'p',
  button: 'button',
  image: 'img',
};

function escapeHtml(s = '') {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toKebab(s) {
  return s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
}

export function generate(root) {
  const css = [];

  function walk(node) {
    const tag = TAGS[node.type] || 'div';
    const cls = 'el-' + node.id;

    const rules = Object.entries(node.styles || {})
      .map(([k, v]) => '  ' + toKebab(k) + ': ' + v + ';')
      .join('\n');
    if (rules) css.push('.' + cls + ' {\n' + rules + '\n}');

    if (node.type === 'image') {
      const src = escapeHtml(node.props?.src);
      const alt = escapeHtml(node.props?.alt || '');
      return '<img class="' + cls + '" src="' + src + '" alt="' + alt + '" />';
    }

    const inner = node.children?.length
      ? node.children.map(walk).join('\n')
      : escapeHtml(node.props?.text || '');

    return '<' + tag + ' class="' + cls + '">' + inner + '</' + tag + '>';
  }

  const html = walk(root);
  return { html, css: css.join('\n\n') };
}