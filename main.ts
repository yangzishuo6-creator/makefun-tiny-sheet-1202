const fs = require('node:fs')
const input = process.env.MAKEFUN_INPUT_DIR || '/input'
const output = process.env.MAKEFUN_OUTPUT_DIR || '/output'
const precedence = [['=', '<>', '<', '>', '<=', '>='], ['&'], ['+', '-'], ['*', '/'], ['^'], ['%']]
const reference = /^\$?[A-Z]\$?[1-9]\d{0,2}(?::\$?[A-Z]\$?[1-9]\d{0,2})?$/
const valueError = '#VALUE!'
const numericError = '#NUM!'
const divisionError = '#DIV/0!'
const missing = '#N/A'
const circular = '#CIRC!'
const day = 86400000
const epoch = 25569

function parse(source) {
  const tokens = source.match(/"(?:[^"]|"")*"|\$?[A-Z]\$?[1-9]\d{0,2}(?::\$?[A-Z]\$?[1-9]\d{0,2})?(?![\w.(])|[a-zA-Z_][\w.]*|\d+(?:\.\d+)?|<>|<=|>=|[^\s]/g)
  let cursor = 0
  function primary() {
    const token = tokens[cursor++]
    if (token === '(') {
      const node = expression()
      cursor++
      return node
    }
    if (token === '+' || token === '-') return {type: 'unary', token, child: primary()}
    if (tokens[cursor] === '(') {
      const args = []
      if (tokens[++cursor] !== ')') {
        do args.push(expression())
        while (tokens[cursor++] === ',')
      } else cursor++
      return {type: 'call', token: token.toUpperCase(), args}
    }
    if (reference.test(token)) {
      const [first, last = first] = token.replaceAll('$', '').split(':')
      const cols = [first[0], last[0]].sort()
      const rows = [+first.slice(1), +last.slice(1)].sort((a, b) => a - b)
      return {type: 'reference', single: !token.includes(':'), cols, rows}
    }
    if (token[0] === '"') return {type: 'literal', value: token.slice(1, -1).replaceAll('""', '"')}
    if (/^\d/.test(token)) return {type: 'literal', value: +token}
    if (/^(TRUE|FALSE)$/i.test(token)) return {type: 'literal', value: /^TRUE$/i.test(token)}
    return {type: 'name'}
  }
  function expression(level = 0) {
    if (level === precedence.length) return primary()
    let left = expression(level + 1)
    while (precedence[level].includes(tokens[cursor])) {
      const token = tokens[cursor++]
      left = token === '%' ? {type: 'unary', token, child: left} :
        {type: 'binary', token, left, right: expression(level + 1)}
    }
    return left
  }
  return expression()
}

function* cells(rect) {
  for (let row = rect.rows[0]; row <= rect.rows[1]; row++)
    for (let col = rect.cols[0].charCodeAt(0); col <= rect.cols[1].charCodeAt(0); col++)
      yield String.fromCharCode(col) + row
}

function* dependencies(node) {
  if (node.type === 'reference') yield* cells(node)
  if (node.child) yield* dependencies(node.child)
  if (node.left) {
    yield* dependencies(node.left)
    yield* dependencies(node.right)
  }
  for (const arg of node.args || []) yield* dependencies(arg)
}

function constant(text) {
  if (text.startsWith("'")) return text.slice(1)
  if (text === 'TRUE' || text === 'FALSE') return text === 'TRUE'
  return /^-?\d+(\.\d+)?$/.test(text) ? +text : text
}

function number(value) {
  if (typeof value !== 'string') return +value
  const match = value.match(/^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(%?)\s*$/i)
  if (!match) throw valueError
  return +match[1] / (match[2] ? 100 : 1)
}

function string(value) {
  return value === null ? '' : typeof value === 'number' ? String(+value.toPrecision(15)) :
    typeof value === 'boolean' ? String(value).toUpperCase() : value
}

function boolean(value) {
  if (typeof value !== 'string') return Boolean(value)
  if (/^TRUE$/i.test(value)) return true
  if (/^FALSE$/i.test(value)) return false
  throw valueError
}

function order(a, b) {
  const blank = {number: 0, string: '', boolean: false}
  a = a ?? blank[typeof b] ?? 0
  b = b ?? blank[typeof a]
  const rank = {number: 0, string: 1, boolean: 2}
  if (typeof a !== typeof b) return rank[typeof a] - rank[typeof b]
  if (typeof a === 'string') {
    a = a.toLowerCase()
    b = b.toLowerCase()
  }
  return a > b ? 1 : a < b ? -1 : 0
}

function finite(value) {
  if (!Number.isFinite(value)) throw numericError
  return value
}

function workbook(text) {
  const values = new Map()
  const formulas = new Map()
  for (const line of text.split('\n')) {
    if (!line) continue
    const [ref, content] = line.split('\t')
    if (content.startsWith('=')) formulas.set(ref, parse(content.slice(1)))
    else values.set(ref, constant(content))
  }

  const graph = new Map([...formulas].map(([ref, node]) =>
    [ref, [...dependencies(node)].filter(dep => formulas.has(dep))]))
  for (const ref of formulas.keys()) {
    const seen = new Set()
    function reaches(current) {
      if (current === ref) return true
      if (seen.has(current)) return false
      seen.add(current)
      return graph.get(current).some(reaches)
    }
    if (graph.get(ref).some(reaches)) values.set(ref, {error: circular})
  }

  function read(ref) {
    if (!values.has(ref) && formulas.has(ref)) {
      try {
        values.set(ref, evaluate(formulas.get(ref)) ?? 0)
      } catch (error) {
        if (typeof error !== 'string') throw error
        values.set(ref, {error})
      }
    }
    const value = values.get(ref) ?? null
    if (value?.error) throw value.error
    return value
  }

  function binary(op, left, right) {
    if (op === '&') return string(evaluate(left)) + string(evaluate(right))
    if (precedence[0].includes(op)) {
      const cmp = order(evaluate(left), evaluate(right))
      return {'=': cmp === 0, '<>': cmp !== 0, '<': cmp < 0,
        '>': cmp > 0, '<=': cmp <= 0, '>=': cmp >= 0}[op]
    }
    const a = number(evaluate(left))
    const b = number(evaluate(right))
    if (op === '+') return finite(a + b)
    if (op === '-') return finite(a - b)
    if (op === '*') return finite(a * b)
    if (op === '/' && !b || op === '^' && !a && b < 0) throw divisionError
    if (op === '/') return finite(a / b)
    if (!a && !b) throw numericError
    return finite(a ** b)
  }

  function call(name, args) {
    const get = index => evaluate(args[index])
    const integer = index => Math.trunc(number(get(index)))
    function rect(index) {
      if (args[index].type !== 'reference') throw valueError
      return args[index]
    }
    if (name === 'IF') return boolean(get(0)) ? get(1) : args.length === 3 && get(2)
    if (name === 'LEN') return string(get(0)).length
    if (name === 'LEFT' || name === 'RIGHT') {
      const text = string(get(0))
      const count = args.length === 2 ? integer(1) : 1
      if (count < 0) throw valueError
      return name === 'LEFT' ? text.slice(0, count) : count ? text.slice(-count) : ''
    }
    if (name === 'DATE') {
      const year = integer(0)
      const serial = Date.UTC(year, integer(1) - 1, integer(2)) / day + epoch
      if (year < 1900 || year > 9999 || serial < 61 || serial > 2958465) throw numericError
      return serial
    }
    if (['YEAR', 'MONTH', 'DAY'].includes(name)) {
      const serial = Math.floor(number(get(0)))
      if (serial < 61 || serial > 2958465) throw numericError
      const date = new Date((serial - epoch) * day)
      return name === 'YEAR' ? date.getUTCFullYear() : name === 'MONTH' ? date.getUTCMonth() + 1 : date.getUTCDate()
    }
    if (['INDEX', 'MATCH', 'VLOOKUP'].includes(name)) {
      const index = name === 'INDEX'
      const match = name === 'MATCH'
      const key = index ? null : get(0)
      if (!index && key === null) throw missing
      const {rows: [top, bottom], cols: [left, right]} = rect(+!index)
      const width = right.charCodeAt(0) - left.charCodeAt(0) + 1
      let row = index ? integer(1) : 1
      let col = match || index && args.length === 2 ? 1 : integer(2)
      if (index && args.length === 2 && top === bottom && width > 1) [row, col] = [1, row]
      const mode = index ? 0 : match ? args.length === 3 ? Math.sign(integer(2)) : 1 :
        args.length === 3 || boolean(get(3)) ? 1 : 0
      if (row < 1 || col < 1) throw valueError
      if (row > bottom - top + 1 || col > width) throw '#REF!'
      if (!index) {
        if (match && width > 1 && top !== bottom) throw missing
        let position = 0
        row = 0
        for (const ref of cells({rows: [top, bottom], cols: [left, match ? right : left]})) {
          position++
          let candidate
          try { candidate = read(ref) } catch (error) {
            if (typeof error !== 'string') throw error
            continue
          }
          if (candidate === null || typeof candidate !== typeof key) continue
          const cmp = order(candidate, key)
          if (mode && cmp * mode > 0) break
          if (mode || cmp === 0) row = position
          if (!mode && row) break
        }
        if (!row) throw missing
      }
      return match ? row : read(String.fromCharCode(left.charCodeAt(0) + col - 1) + (top + row - 1))
    }
    if (['SUM', 'AVERAGE', 'MIN', 'MAX', 'COUNT', 'CONCAT'].includes(name)) {
      const results = []
      function add(value, fromRef) {
        if (name === 'CONCAT') results.push(string(value))
        else if (typeof value === 'number') results.push(value)
        else if (!fromRef && !(name === 'COUNT' && value === null)) results.push(number(value))
      }
      function collect(getValue, fromRef) {
        try { add(getValue(), fromRef) } catch (error) {
          if (name !== 'COUNT' || typeof error !== 'string') throw error
        }
      }
      for (const arg of args) {
        if (arg.type === 'reference') for (const ref of cells(arg)) collect(() => read(ref), true)
        else collect(() => evaluate(arg), false)
      }
      if (name === 'COUNT') return results.length
      if (name === 'CONCAT') return results.join('')
      if (name === 'MIN') return results.length ? Math.min(...results) : 0
      if (name === 'MAX') return results.length ? Math.max(...results) : 0
      const sum = results.reduce((a, b) => a + b, 0)
      if (name === 'SUM') return finite(sum)
      if (!results.length) throw divisionError
      return finite(sum / results.length)
    }
    throw '#NAME?'
  }

  function evaluate(node) {
    switch (node.type) {
      case 'literal': return node.value
      case 'reference':
        if (!node.single) throw valueError
        return read(node.cols[0] + node.rows[0])
      case 'binary': return binary(node.token, node.left, node.right)
      case 'call': return call(node.token, node.args)
      case 'unary': {
        const value = evaluate(node.child)
        return node.token === '+' ? value : node.token === '-' ? -number(value) : number(value) / 100
      }
      default: throw '#NAME?'
    }
  }

  let answer = ''
  for (const ref of formulas.keys()) {
    let formatted
    try {
      const value = read(ref)
      formatted = typeof value === 'string' ? JSON.stringify(value) : String(value).toUpperCase()
      if (typeof value === 'number') formatted = String(value)
    } catch (error) {
      if (typeof error !== 'string') throw error
      formatted = error
    }
    answer += ref + '\t' + formatted + '\n'
  }
  return answer
}

for (const entry of fs.readdirSync(input, {withFileTypes: true})) {
  if (!entry.isDirectory()) continue
  const dir = output + '/' + entry.name
  const answer = workbook(fs.readFileSync(input + '/' + entry.name + '/workbook.txt', 'utf8'))
  fs.mkdirSync(dir, {recursive: true})
  fs.writeFileSync(dir + '/values.txt', answer)
}
