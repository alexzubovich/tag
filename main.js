// import './style.css'
import { canSlide, getHintMoves, isSolved, shuffleSolvable } from './solver.js'

const HINT_COOLDOWN_MS = 3 * 60 * 1000
const HINT_STORAGE_KEY = 'pyatnashki-hint-used-at'
const SIZE = 3

const app = document.querySelector('#app')

app.innerHTML = `
  <header class="brand">
    <h1>Новогодние пятнашки</h1>
    <p>Собери картинку — и узнай секретную цифру!</p>
  </header>

  <div class="toolbar">
    <div class="stat" id="moves">Ходы: 0</div>
    <button type="button" class="btn btn-hint" id="hint-btn">Подсказка</button>
    <button type="button" class="btn btn-shuffle" id="shuffle-btn">Заново</button>
  </div>

  <div class="board-wrap">
    <div class="board" id="board" aria-label="Игровое поле пятнашек 3 на 3" role="grid"></div>
    <div class="secret" id="secret" aria-live="polite">
      <span class="secret-number">8</span>
      <p class="secret-caption">Секретная цифра!</p>
    </div>
    <div class="sparkles" id="sparkles" aria-hidden="true"></div>
  </div>

  <div class="hint-toast" id="hint-toast" role="status"></div>
`

const boardEl = document.querySelector('#board')
const movesEl = document.querySelector('#moves')
const hintBtn = document.querySelector('#hint-btn')
const shuffleBtn = document.querySelector('#shuffle-btn')
const secretEl = document.querySelector('#secret')
const sparklesEl = document.querySelector('#sparkles')
const toastEl = document.querySelector('#hint-toast')

/** @type {number[]} */
let state = shuffleSolvable()
let moves = 0
let locked = false
/** @type {ReturnType<typeof setTimeout> | null} */
let hintClearTimer = null
/** @type {ReturnType<typeof setInterval> | null} */
let cooldownTimer = null

function cellPosition(index) {
  const row = Math.floor(index / SIZE)
  const col = index % SIZE
  const gap = 6
  // left/top as percentages with gap accounted via calc in CSS width;
  // use same gap units in px relative to board via CSS variables feel.
  return {
    left: `calc(${gap}px + ${col} * ((100% - ${gap * 4}px) / 3 + ${gap}px))`,
    top: `calc(${gap}px + ${row} * ((100% - ${gap * 4}px) / 3 + ${gap}px))`,
  }
}

function bgPosition(tileId) {
  const row = Math.floor(tileId / SIZE)
  const col = tileId % SIZE
  return `${(col / 2) * 100}% ${(row / 2) * 100}%`
}

function renderBoard({ animatePositions = true } = {}) {
  boardEl.replaceChildren()

  state.forEach((tileId, index) => {
    if (tileId === 8) return

    const tile = document.createElement('button')
    tile.type = 'button'
    tile.className = 'tile'
    tile.dataset.tile = String(tileId)
    tile.dataset.index = String(index)
    tile.setAttribute('aria-label', `Кусочек картинки ${tileId + 1}`)
    tile.style.backgroundPosition = bgPosition(tileId)

    const pos = cellPosition(index)
    tile.style.left = pos.left
    tile.style.top = pos.top
    if (!animatePositions) {
      tile.style.transition = 'none'
    }

    tile.addEventListener('click', () => onTileClick(index))
    boardEl.appendChild(tile)

    if (!animatePositions) {
      requestAnimationFrame(() => {
        tile.style.transition = ''
      })
    }
  })
}

function onTileClick(index) {
  if (locked) return
  if (!canSlide(state, index)) return

  clearHints()
  const empty = state.indexOf(8)
  ;[state[index], state[empty]] = [state[empty], state[index]]
  moves += 1
  movesEl.textContent = `Ходы: ${moves}`
  renderBoard()

  if (isSolved(state)) {
    void playWinSequence()
  }
}

function showToast(message, ms = 2800) {
  toastEl.textContent = message
  toastEl.classList.add('show')
  window.clearTimeout(showToast._t)
  showToast._t = window.setTimeout(() => {
    toastEl.classList.remove('show')
  }, ms)
}

function getLastHintAt() {
  const raw = localStorage.getItem(HINT_STORAGE_KEY)
  const n = Number(raw)
  return Number.isFinite(n) ? n : 0
}

function remainingCooldown() {
  const elapsed = Date.now() - getLastHintAt()
  return Math.max(0, HINT_COOLDOWN_MS - elapsed)
}

function formatCooldown(ms) {
  const totalSec = Math.ceil(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function updateHintButton() {
  const left = remainingCooldown()
  if (left > 0 || locked) {
    hintBtn.disabled = true
    if (left > 0) {
      hintBtn.textContent = `Подсказка ${formatCooldown(left)}`
    } else {
      hintBtn.textContent = 'Подсказка'
    }
  } else {
    hintBtn.disabled = false
    hintBtn.textContent = 'Подсказка'
  }
}

function startCooldownTicker() {
  if (cooldownTimer) clearInterval(cooldownTimer)
  updateHintButton()
  cooldownTimer = setInterval(updateHintButton, 1000)
}

function clearHints() {
  if (hintClearTimer) {
    clearTimeout(hintClearTimer)
    hintClearTimer = null
  }
  boardEl.querySelectorAll('.tile.hint-step').forEach((el) => {
    el.classList.remove('hint-step')
    el.querySelector('.hint-badge')?.remove()
  })
}

function showHints() {
  if (locked) return

  const left = remainingCooldown()
  if (left > 0) {
    showToast(`Подсказка будет через ${formatCooldown(left)}`)
    return
  }

  if (isSolved(state)) {
    showToast('Картинка уже собрана!')
    return
  }

  const path = getHintMoves(state, 3)
  if (!path.length) {
    showToast('Не удалось найти подсказку')
    return
  }

  localStorage.setItem(HINT_STORAGE_KEY, String(Date.now()))
  updateHintButton()
  clearHints()

  // Highlight tiles that should move, in order (from index in current board)
  path.forEach((move, i) => {
    const tileEl = boardEl.querySelector(`.tile[data-tile="${move.tile}"]`)
    if (!tileEl) return
    tileEl.classList.add('hint-step')
    const badge = document.createElement('span')
    badge.className = 'hint-badge'
    badge.textContent = String(i + 1)
    tileEl.appendChild(badge)
  })

  showToast(
    path.length === 1
      ? 'Сдвинь кусочек с цифрой 1'
      : `Сдвинь по порядку: ${path.map((_, i) => i + 1).join(' → ')}`,
  )

  hintClearTimer = setTimeout(clearHints, 8000)
}

function spawnSparkles() {
  sparklesEl.replaceChildren()
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('span')
    s.className = 'sparkle'
    const angle = (Math.PI * 2 * i) / 28 + Math.random() * 0.4
    const dist = 80 + Math.random() * 140
    s.style.left = '50%'
    s.style.top = '50%'
    s.style.setProperty('--sx', `${Math.cos(angle) * dist}px`)
    s.style.setProperty('--sy', `${Math.sin(angle) * dist}px`)
    s.style.background = i % 3 === 0 ? '#f5d76e' : i % 3 === 1 ? '#fff' : '#ff8f7a'
    s.style.animationDelay = `${Math.random() * 0.2}s`
    sparklesEl.appendChild(s)
  }
  setTimeout(() => sparklesEl.replaceChildren(), 1200)
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function playWinSequence() {
  locked = true
  clearHints()
  updateHintButton()
  shuffleBtn.disabled = true
  boardEl.classList.add('celebrating')
  showToast('Ура! Картинка собрана!', 2000)

  await wait(280)

  // Fly in the missing 9th piece into the empty cell
  const emptyIndex = state.indexOf(8)
  const ninth = document.createElement('div')
  ninth.className = 'tile flying-in'
  ninth.dataset.tile = '8'
  ninth.style.backgroundPosition = bgPosition(8)
  ninth.style.cursor = 'default'
  const pos = cellPosition(emptyIndex)
  ninth.style.left = pos.left
  ninth.style.top = pos.top
  boardEl.appendChild(ninth)

  await wait(1000)
  spawnSparkles()
  await wait(350)

  // Explode all tiles outward
  const tiles = [...boardEl.querySelectorAll('.tile')]
  const boardRect = boardEl.getBoundingClientRect()
  const cx = boardRect.width / 2
  const cy = boardRect.height / 2

  tiles.forEach((tile, i) => {
    const rect = tile.getBoundingClientRect()
    const tx = rect.left - boardRect.left + rect.width / 2
    const ty = rect.top - boardRect.top + rect.height / 2
    const dx = tx - cx
    const dy = ty - cy
    const len = Math.hypot(dx, dy) || 1
    const boost = 180 + Math.random() * 120
    const ox = (dx / len) * boost + (Math.random() - 0.5) * 60
    const oy = (dy / len) * boost - 40 - Math.random() * 80
    const rot = (Math.random() > 0.5 ? 1 : -1) * (40 + Math.random() * 120)

    tile.classList.remove('flying-in')
    tile.classList.add('exploding')
    tile.style.setProperty('--ox', `${ox}px`)
    tile.style.setProperty('--oy', `${oy}px`)
    tile.style.setProperty('--rot', `${rot}deg`)
    // Inline keyframes via transform in animation — set final transform through CSS var workaround:
    tile.style.animation = 'none'
    // Force reflow then apply custom explode
    void tile.offsetWidth
    tile.style.transition =
      'transform 1.15s cubic-bezier(0.2, 0.7, 0.3, 1), opacity 1.15s ease, filter 1.15s ease'
    tile.style.transform = `translate(${ox}px, ${oy}px) rotate(${rot}deg) scale(0.35)`
    tile.style.opacity = '0'
    tile.style.filter = 'brightness(1.5)'
    tile.style.transitionDelay = `${i * 28}ms`
  })

  await wait(1300)
  boardEl.replaceChildren()
  boardEl.classList.remove('celebrating')
  secretEl.classList.add('visible')
  spawnSparkles()
  showToast('Секретная цифра — 8!', 4000)

  shuffleBtn.disabled = false
  shuffleBtn.textContent = 'Играть ещё'
  updateHintButton()
}

function resetGame() {
  locked = false
  clearHints()
  secretEl.classList.remove('visible')
  boardEl.classList.remove('celebrating')
  sparklesEl.replaceChildren()
  toastEl.classList.remove('show')
  window.clearTimeout(showToast._t)
  state = shuffleSolvable()
  moves = 0
  movesEl.textContent = 'Ходы: 0'
  shuffleBtn.textContent = 'Заново'
  shuffleBtn.disabled = false
  renderBoard({ animatePositions: false })
  updateHintButton()
}

hintBtn.addEventListener('click', showHints)
shuffleBtn.addEventListener('click', resetGame)

renderBoard({ animatePositions: false })
startCooldownTicker()

// Dev-only helpers for manual / automated testing
if (import.meta.env.DEV) {
  window.__setNearWin = () => {
    locked = false
    secretEl.classList.remove('visible')
    boardEl.classList.remove('celebrating')
    state = [0, 1, 2, 3, 4, 5, 6, 8, 7]
    moves = 0
    movesEl.textContent = 'Ходы: 0'
    shuffleBtn.textContent = 'Заново'
    shuffleBtn.disabled = false
    clearHints()
    renderBoard({ animatePositions: false })
    updateHintButton()
  }
}
