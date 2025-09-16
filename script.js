/* script.js - simple, robust calculator logic with precedence (shunting-yard) */

const expressionEl = document.getElementById('expression');
const displayEl = document.getElementById('display');
const buttons = document.querySelectorAll('.btn');

let current = '0';       // current input shown on the main display
let expression = '';     // stored left part (without current)
let lastKey = '';        // 'number' | 'operator' | 'equals' etc.

function updateUI(){
  expressionEl.textContent = expression;
  displayEl.textContent = current;
}

/* ---------- input handlers ---------- */

function pressNumber(d){
  if (lastKey === 'equals') {
    expression = '';
    current = d;
  } else if (current === '0') {
    current = d;
  } else {
    current += d;
  }
  lastKey = 'number'; updateUI();
}

function pressDecimal(){
  if (lastKey === 'equals'){ expression = ''; current = '0.'; }
  else if (!current.includes('.')) current += '.';
  lastKey = 'decimal'; updateUI();
}

function pressOperator(op){ // op is one of '+','-','*','/'
  if (lastKey === 'operator') {
    // replace last operator (expression ends with trailing operator)
    expression = expression.trim();
    if (expression.endsWith('+') || expression.endsWith('-') || expression.endsWith('*') || expression.endsWith('/')) {
      expression = expression.slice(0, -1) + op;
    } else {
      expression = expression + ' ' + op;
    }
  } else {
    // push current into expression
    expression = (expression ? (expression + ' ' + current) : current) + ' ' + op;
    current = '0';
  }
  lastKey = 'operator'; updateUI();
}

function pressEquals(){
  let full = expression ? (expression + ' ' + current) : current;
  full = full.trim();
  if (!full) return;
  const result = evaluateExpression(full);
  current = result;
  expression = '';
  lastKey = 'equals'; updateUI();
}

function pressAllClear(){
  current = '0'; expression = ''; lastKey = ''; updateUI();
}

function pressDelete(){
  if (lastKey === 'equals'){ current = '0'; expression = ''; lastKey = ''; updateUI(); return; }
  if (current.length > 1){ current = current.slice(0, -1); }
  else { current = '0'; }
  lastKey = 'delete'; updateUI();
}

function pressNegate(){
  if (current === '0') return;
  if (current.startsWith('-')) current = current.slice(1);
  else current = '-' + current;
  lastKey = 'negate'; updateUI();
}

function pressPercent(){
  // convert current to percentage
  const n = parseFloat(current);
  if (!isNaN(n)){
    current = (n / 100).toString();
  }
  lastKey = 'percent'; updateUI();
}

/* ---------- wire buttons ---------- */
buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    const val = btn.dataset.value;
    if (!action) return;
    switch(action){
      case 'number': pressNumber(val); break;
      case 'decimal': pressDecimal(); break;
      case 'operator': pressOperator(val); break;
      case 'equals': pressEquals(); break;
      case 'all-clear': pressAllClear(); break;
      case 'delete': pressDelete(); break;
      case 'percent': pressPercent(); break;
      default: break;
    }
  });
});

/* allow a separate +/- button if you add one later (not present in layout).
   here's an example hook: document.querySelector('[data-action="negate"]').addEventListener(...); */

/* ---------- keyboard support ---------- */
document.addEventListener('keydown', (e) => {
  if (/^[0-9]$/.test(e.key)) { pressNumber(e.key); e.preventDefault(); return; }
  if (e.key === '.') { pressDecimal(); e.preventDefault(); return; }
  if (e.key === 'Enter' || e.key === '=') { pressEquals(); e.preventDefault(); return; }
  if (e.key === 'Backspace') { pressDelete(); e.preventDefault(); return; }
  if (e.key === 'Escape' || e.key.toLowerCase() === 'c') { pressAllClear(); e.preventDefault(); return; }
  if (e.key === '%') { pressPercent(); e.preventDefault(); return; }
  if (['+','-','*','/'].includes(e.key)) { pressOperator(e.key); e.preventDefault(); return; }
});

/* ---------- expression evaluator (safe) ---------- */
/* supports numbers (with decimals), unary minus, + - * / and respects precedence */

function tokenize(expr){
  // remove accidental multiple spaces
  expr = expr.replace(/\s+/g, '');
  const tokens = [];
  let i = 0;
  while (i < expr.length){
    const ch = expr[i];
    // number (including unary minus)
    if ((ch >= '0' && ch <= '9') || ch === '.'){
      let num = ch; i++;
      while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
        num += expr[i++]; 
      }
      tokens.push(num);
      continue;
    }

    if (ch === '-' ){
      // unary minus if start or previous is operator or '('
      const prev = tokens.length ? tokens[tokens.length - 1] : null;
      if (!prev || ['+','-','*','/','('].includes(prev)) {
        // parse negative number
        let num = '-'; i++;
        while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
          num += expr[i++];
        }
        tokens.push(num);
        continue;
      } else {
        tokens.push('-'); i++; continue;
      }
    }

    if ('+*/()'.includes(ch)) {
      tokens.push(ch); i++; continue;
    }

    // / or * etc handled above; any other char invalid
    return null;
  }
  return tokens;
}

function infixToPostfix(tokens){
  if (!tokens) return null;
  const prec = {'+':1,'-':1,'*':2,'/':2};
  const out = [];
  const ops = [];
  for (const t of tokens){
    if (!isNaN(t)) { out.push(t); continue; }
    if (t === '(') { ops.push(t); continue; }
    if (t === ')') {
      while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop());
      if (!ops.length) return null; // mismatched paren
      ops.pop(); // pop '('
      continue;
    }
    // operator
    while (ops.length && ops[ops.length - 1] !== '(' && prec[ops[ops.length - 1]] >= prec[t]) {
      out.push(ops.pop());
    }
    ops.push(t);
  }
  while (ops.length) {
    const op = ops.pop();
    if (op === '(' || op === ')') return null;
    out.push(op);
  }
  return out;
}

function evalPostfix(post){
  if (!post) return null;
  const st = [];
  for (const t of post){
    if (!isNaN(t)) { st.push(parseFloat(t)); continue; }
    const b = st.pop(); const a = st.pop();
    if (a === undefined || b === undefined) return null;
    let r = null;
    if (t === '+') r = a + b;
    else if (t === '-') r = a - b;
    else if (t === '*') r = a * b;
    else if (t === '/') {
      if (b === 0) return null;
      r = a / b;
    } else return null;
    st.push(r);
  }
  if (st.length !== 1) return null;
  return st[0];
}

function formatResult(n){
  if (n === null || !isFinite(n)) return 'Error';
  // trim to max 10 decimal places and remove trailing zeros
  const s = parseFloat(parseFloat(n.toFixed(10))).toString();
  return s;
}

function evaluateExpression(exprString){
  // exprString may look like "2 + 3 * 4" or "12/4+5"
  // sanitize: allow only digits, dot, + - * / ( )
  if (/[^0-9+\-*/().\s]/.test(exprString)) return 'Error';
  const tokens = tokenize(exprString);
  if (!tokens) return 'Error';
  const postfix = infixToPostfix(tokens);
  if (!postfix) return 'Error';
  const val = evalPostfix(postfix);
  return formatResult(val);
}

/* initialize */
updateUI();
