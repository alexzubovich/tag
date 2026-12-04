/** 8-puzzle solver: A* with Manhattan distance. Empty tile = 8. */

const SIZE = 3
const GOAL = [0, 1, 2, 3, 4, 5, 6, 7, 8]

function key(state) {
  return state.join(',')
}

function manhattan(state) {
  let dist = 0
  for (let i = 0; i < 9; i++) {
    const v = state[i]
    if (v === 8) continue
    const goalRow = Math.floor(v / SIZE)
    const goalCol = v % SIZE
    const row = Math.floor(i / SIZE)
    const col = i % SIZE
    dist += Math.abs(row - goalRow) + Math.abs(col - goalCol)
  }
  return dist
}

function neighbors(state) {
  const empty = state.indexOf(8)
  const row = Math.floor(empty / SIZE)
  const col = empty % SIZE
  const moves = []
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ]

  for (const [dr, dc] of dirs) {
    const nr = row + dr
    const nc = col + dc
    if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) continue
    const ni = nr * SIZE + nc
    const next = state.slice()
    next[empty] = next[ni]
    next[ni] = 8
    // The tile that moved into the empty cell
    moves.push({ state: next, movedTile: state[ni], from: ni, to: empty })
  }
  return moves
}

/**
 * Returns up to `limit` next optimal moves from current state toward the goal.
 * Each move: { tile, from, to }
 */
export function getHintMoves(state, limit = 3) {
  if (key(state) === key(GOAL)) return []

  const startKey = key(state)
  const open = [{ state, g: 0, f: manhattan(state), parent: null, move: null }]
  const bestG = new Map([[startKey, 0]])

  while (open.length) {
    open.sort((a, b) => a.f - b.f || a.g - b.g)
    const current = open.shift()
    const currentKey = key(current.state)

    if (currentKey === key(GOAL)) {
      const path = []
      let node = current
      while (node.parent) {
        path.push(node.move)
        node = node.parent
      }
      path.reverse()
      return path.slice(0, limit)
    }

    if ((bestG.get(currentKey) ?? Infinity) < current.g) continue

    for (const n of neighbors(current.state)) {
      const nk = key(n.state)
      const g = current.g + 1
      if (g >= (bestG.get(nk) ?? Infinity)) continue
      bestG.set(nk, g)
      open.push({
        state: n.state,
        g,
        f: g + manhattan(n.state),
        parent: current,
        move: { tile: n.movedTile, from: n.from, to: n.to },
      })
    }
  }

  return []
}

export function isSolved(state) {
  return key(state) === key(GOAL)
}

/** Fisher-Yates shuffle that guarantees a solvable odd/even permutation for 8-puzzle. */
export function shuffleSolvable() {
  const tiles = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  do {
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[tiles[i], tiles[j]] = [tiles[j], tiles[i]]
    }
  } while (!isSolvable(tiles) || isSolved(tiles))
  return tiles
}

function isSolvable(state) {
  const flat = state.filter((t) => t !== 8)
  let inversions = 0
  for (let i = 0; i < flat.length; i++) {
    for (let j = i + 1; j < flat.length; j++) {
      if (flat[i] > flat[j]) inversions++
    }
  }
  return inversions % 2 === 0
}

export function canSlide(state, index) {
  const empty = state.indexOf(8)
  const er = Math.floor(empty / SIZE)
  const ec = empty % SIZE
  const r = Math.floor(index / SIZE)
  const c = index % SIZE
  return (Math.abs(er - r) === 1 && ec === c) || (Math.abs(ec - c) === 1 && er === r)
}

export { SIZE, GOAL }
