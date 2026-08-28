const dollarTagAt = (sql, index) => {
  const match = sql.slice(index).match(/^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/);
  return match?.[0] || null;
};

const hasExecutableSql = (statement) => statement
  .replace(/--.*$/gm, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .trim()
  .length > 0;

// Split a SQL script without breaking quoted strings, comments, or PostgreSQL
// dollar-quoted function bodies.
export const splitSqlStatements = (sql = '') => {
  const statements = [];
  let current = '';
  let singleQuoted = false;
  let doubleQuoted = false;
  let lineComment = false;
  let blockCommentDepth = 0;
  let dollarTag = null;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    const next = sql[index + 1];

    if (lineComment) {
      current += char;
      if (char === '\n') lineComment = false;
      continue;
    }

    if (blockCommentDepth > 0) {
      current += char;
      if (char === '/' && next === '*') {
        current += next;
        blockCommentDepth += 1;
        index += 1;
      } else if (char === '*' && next === '/') {
        current += next;
        blockCommentDepth -= 1;
        index += 1;
      }
      continue;
    }

    if (dollarTag) {
      if (sql.startsWith(dollarTag, index)) {
        current += dollarTag;
        index += dollarTag.length - 1;
        dollarTag = null;
      } else {
        current += char;
      }
      continue;
    }

    if (singleQuoted) {
      current += char;
      if (char === "'" && next === "'") {
        current += next;
        index += 1;
      } else if (char === "'") {
        singleQuoted = false;
      }
      continue;
    }

    if (doubleQuoted) {
      current += char;
      if (char === '"' && next === '"') {
        current += next;
        index += 1;
      } else if (char === '"') {
        doubleQuoted = false;
      }
      continue;
    }

    if (char === '-' && next === '-') {
      current += `${char}${next}`;
      lineComment = true;
      index += 1;
      continue;
    }
    if (char === '/' && next === '*') {
      current += `${char}${next}`;
      blockCommentDepth = 1;
      index += 1;
      continue;
    }
    if (char === "'") {
      current += char;
      singleQuoted = true;
      continue;
    }
    if (char === '"') {
      current += char;
      doubleQuoted = true;
      continue;
    }
    if (char === '$') {
      const tag = dollarTagAt(sql, index);
      if (tag) {
        current += tag;
        dollarTag = tag;
        index += tag.length - 1;
        continue;
      }
    }

    if (char === ';') {
      const statement = current.trim();
      if (statement && hasExecutableSql(statement)) statements.push(`${statement};`);
      current = '';
      continue;
    }

    current += char;
  }

  const trailing = current.trim();
  if (trailing && hasExecutableSql(trailing)) statements.push(trailing);
  return statements;
};

export default splitSqlStatements;
