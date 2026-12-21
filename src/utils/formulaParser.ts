/**
 * Parser aritmético recursivo descendente seguro (sin eval ni new Function).
 * Soporta +, -, *, /, paréntesis, unario - y funciones: ceil, floor, round, abs, max, min.
 */

type Token =
  | { type: 'num'; value: number }
  | { type: 'id'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  ceil: (x = 0) => Math.ceil(x),
  floor: (x = 0) => Math.floor(x),
  round: (x = 0) => Math.round(x),
  abs: (x = 0) => Math.abs(x),
  max: (...args) => (args.length ? Math.max(...args) : 0),
  min: (...args) => (args.length ? Math.min(...args) : 0),
};

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dots = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dots++;
        if (dots > 1) throw new Error('Número inválido');
        numStr += input[i++];
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error('Número inválido');
      tokens.push({ type: 'num', value: val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        id += input[i++];
      }
      tokens.push({ type: 'id', value: id });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    throw new Error(`Carácter no permitido: "${ch}"`);
  }
  return tokens;
}

export type FormulaResult =
  | { ok: true; value: number }
  | { ok: false; error: string };

export function evaluateFormula(formula: string, vars: Record<string, number>): FormulaResult {
  const trimmed = (formula || '').trim();
  if (!trimmed) return { ok: false, error: 'Fórmula vacía' };

  try {
    const tokens = tokenize(trimmed);
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpression(): number {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek() as any).value in { '+': 1, '-': 1 }) {
        const op = (consume() as { type: 'op'; value: string }).value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm(): number {
      let left = parseUnary();
      while (peek()?.type === 'op' && (peek() as any).value in { '*': 1, '/': 1 }) {
        const op = (consume() as { type: 'op'; value: string }).value;
        const right = parseUnary();
        if (op === '*') {
          left = left * right;
        } else {
          left = right === 0 ? 0 : left / right;
        }
      }
      return left;
    }

    function parseUnary(): number {
      const tok = peek();
      if (tok?.type === 'op' && tok.value === '-') {
        consume();
        return -parseUnary();
      }
      if (tok?.type === 'op' && tok.value === '+') {
        consume();
        return parseUnary();
      }
      return parsePrimary();
    }

    function parsePrimary(): number {
      const tok = peek();
      if (!tok) throw new Error('Expresión incompleta');

      if (tok.type === 'num') {
        consume();
        return tok.value;
      }

      if (tok.type === 'id') {
        consume();
        if (peek()?.type === 'lparen') {
          const fn = FUNCTIONS[tok.value.toLowerCase()];
          if (!fn) throw new Error(`Función no permitida: ${tok.value}`);
          consume(); // '('
          const args: number[] = [];
          if (peek()?.type !== 'rparen') {
            args.push(parseExpression());
            while (peek()?.type === 'comma') {
              consume();
              args.push(parseExpression());
            }
          }
          if (peek()?.type !== 'rparen') throw new Error('Falta paréntesis de cierre');
          consume(); // ')'
          return fn(...args);
        }
        const v = vars[tok.value];
        return typeof v === 'number' && Number.isFinite(v) ? v : 0;
      }

      if (tok.type === 'lparen') {
        consume();
        const val = parseExpression();
        if (peek()?.type !== 'rparen') throw new Error('Falta paréntesis de cierre');
        consume();
        return val;
      }

      throw new Error('Token inesperado');
    }

    const value = parseExpression();
    if (pos < tokens.length) throw new Error('Tokens sobrantes al final de la fórmula');
    if (!Number.isFinite(value)) return { ok: true, value: 0 };
    return { ok: true, value: Number(value.toFixed(3)) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error de fórmula' };
  }
}
