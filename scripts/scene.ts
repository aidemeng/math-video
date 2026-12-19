import { parse } from '@babel/parser';
const referenceFiles = [
  'types.ts',
  'data.ts',
  'style.ts',
  'figure.tsx',
  'visuals.tsx',
  'geometry-scene.tsx',
] as const;
const imports = new Set([
  'react',
  'remotion',
  './math-drawing',
  ...referenceFiles.map((name) => './' + name.replace(/\.tsx?$/, '')),
]);
/** Validate TSX before compiling a trusted local scene for the renderer. */
export function validateCustomScene(
  source: string,
  chapter: string,
  lineIds?: ReadonlySet<string>,
) {
  let ast: ReturnType<typeof parse>;
  try {
    ast = parse(source, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  } catch (error) {
    throw new Error(
      `VIDEO_SCENE_INVALID: ${chapter}: ${error instanceof Error ? error.message : 'invalid TSX'}`,
    );
  }
  if (!ast.program.body.some((node) => node.type === 'ExportDefaultDeclaration'))
    throw new Error(`VIDEO_SCENE_DEFAULT_EXPORT_REQUIRED: ${chapter}`);
  const cueNames = new Set(['S']);
  const cueCalls: { name?: string; member?: string; key?: string }[] = [];
  const visit = (value: unknown) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    const node = value as {
      type?: string;
      source?: { value?: unknown };
      callee?: { type?: string; name?: string };
      [key: string]: unknown;
    };
    if (
      node.type === 'ImportDeclaration' ||
      node.type === 'ExportNamedDeclaration' ||
      node.type === 'ExportAllDeclaration'
    ) {
      if (node.source && !imports.has(String(node.source.value)))
        throw new Error(`VIDEO_SCENE_IMPORT_FORBIDDEN: ${chapter}: ${String(node.source.value)}`);
    }
    if (
      node.type === 'ImportExpression' ||
      node.type === 'TSImportEqualsDeclaration' ||
      node.type === 'TSImportType' ||
      (node.type === 'CallExpression' &&
        (node.callee?.type === 'Import' || node.callee?.name === 'require'))
    )
      throw new Error(`VIDEO_SCENE_IMPORT_FORBIDDEN: ${chapter}: use static drawing imports`);
    // Inspect AST nodes rather than source text: comments and quoted examples are not calls.
    const property = (value: unknown) => {
      const p = value as { name?: string; value?: string } | undefined;
      return p?.name ?? p?.value;
    };
    if (node.type === 'ObjectProperty' && property(node.key) === 'S') {
      const binding = node.value as { type?: string; name?: string };
      if (binding.type === 'Identifier' && binding.name) cueNames.add(binding.name);
    }
    if (node.type === 'VariableDeclarator') {
      const init = node.init as { type?: string; property?: unknown } | undefined;
      const id = node.id as { type?: string; name?: string };
      if (
        init?.type === 'MemberExpression' &&
        property(init.property) === 'S' &&
        id.type === 'Identifier' &&
        id.name
      )
        cueNames.add(id.name);
    }
    if (node.type === 'CallExpression') {
      const callee = node.callee as { type?: string; name?: string; property?: unknown };
      const arg = (
        node.arguments as {
          type?: string;
          value?: string;
          expressions?: unknown[];
          quasis?: { value: { cooked?: string } }[];
        }[]
      )[0];
      const key =
        arg?.type === 'StringLiteral'
          ? arg.value
          : arg?.type === 'TemplateLiteral' && !arg.expressions?.length
            ? arg.quasis?.[0]?.value.cooked
            : undefined;
      cueCalls.push({
        name: callee.type === 'Identifier' ? callee.name : undefined,
        member: callee.type === 'MemberExpression' ? property(callee.property) : undefined,
        key,
      });
    }
    for (const [key, child] of Object.entries(node))
      if (!['loc', 'start', 'end', 'comments', 'tokens'].includes(key)) visit(child);
  };
  visit(ast.program);
  if (lineIds)
    for (const call of cueCalls) {
      if (
        (call.member === 'S' || (call.name && cueNames.has(call.name))) &&
        call.key !== undefined &&
        !lineIds.has(call.key)
      ) {
        throw new Error(
          `VIDEO_SCENE_CUE_INVALID: ${chapter}.${call.key}; use a line ID from this chapter: ${[...lineIds].join(', ')}`,
        );
      }
    }
}
