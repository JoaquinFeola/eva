// EVA on the page. You can carry her anywhere; when you let go, her thread pulls her back to the nearest side.
// She watches the pointer, gets dizzy if you shake her, and remembers where you left her.
// She talks only when you touch her or copy a command. What she says is in VOICE, in i18n.mjs.
(function () {
  var eva = document.querySelector('.eva')
  if (!eva || !window.PointerEvent) return
  var thread = document.querySelector('.eva-thread')
  var line = thread.querySelector('path')
  var eyes = eva.querySelectorAll('.eyes')
  var still = matchMedia('(prefers-reduced-motion: reduce)')
  var KEY = 'eva-place'
  var bubble = document.querySelector('.eva-say')
  var button = document.querySelector('.voice')
  var lines = JSON.parse(eva.dataset.lines)
  var sounds = document.currentScript.src.replace(/[^/]*$/, 'voice/' + document.documentElement.lang + '/')
  var isOn = recall('eva-voice') !== 'off'
  var audio = null, quiet = 0, clicks = 0, said = {}
  var x = 0, y = 0, side = 'right', height = 0.72 // where she rests: a side, and how far down (0 to 1)
  var held = null, frame = 0, mood = 0

  function room() { return { w: document.documentElement.clientWidth, h: window.innerHeight, size: eva.offsetWidth, tall: eva.offsetHeight } }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)) }
  // On a narrow page she peeks from the edge, to cover less text.
  function rest() {
    var r = room(), out = r.w < 720 ? r.size * 0.3 : -12
    return { x: side === 'left' ? -out : r.w - r.size + out, y: clamp(height * r.h, 64, Math.max(64, r.h - r.tall - 8)) }
  }
  function draw() {
    eva.style.transform = 'translate(' + x + 'px,' + y + 'px)'
    var r = room(), wall = side === 'left' ? 0 : r.w, home = rest()
    var cx = x + r.size / 2, cy = y + r.tall * 0.6, from = home.y + r.tall * 0.6
    var far = Math.hypot(cx - wall, cy - from)
    thread.style.opacity = far > r.size * 1.1 ? 1 : 0
    var isLeft = x + r.size / 2 < r.w / 2
    bubble.style.transform = 'translate(' + (isLeft ? Math.max(8, x + r.size + 6) : Math.min(r.w - 8, x - 6)) + 'px,' + (y + r.tall * 0.3) + 'px) translateX(' + (isLeft ? '0' : '-100%') + ')'
    bubble.classList.toggle('left', isLeft)
    line.setAttribute('d', 'M' + wall + ' ' + from + 'Q' + (wall + cx) / 2 + ' ' + (Math.max(from, cy) + Math.max(0, 120 - far / 5)) + ' ' + cx + ' ' + cy)
  }
  function face(name, ms) {
    clearTimeout(mood)
    eva.dataset.face = name
    if (ms) mood = setTimeout(function () { eva.dataset.face = 'idle' }, ms)
  }
  function recall(key) { try { return localStorage.getItem(key) } catch (e) { return null } }
  function keep(key, value) { try { localStorage.setItem(key, value) } catch (e) {} }
  function hush() { if (audio) { audio.pause(); audio = null } }
  // The bubble shows the words too: for whoever mutes her, or cannot hear her.
  function say(name) {
    hush()
    clearTimeout(quiet)
    bubble.textContent = lines[name]
    bubble.classList.add('on')
    draw()
    quiet = setTimeout(function () { bubble.classList.remove('on') }, 3200)
    if (!isOn) return
    audio = new Audio(sounds + name + '.mp3')
    // A browser can refuse the sound before the first click. The bubble stays.
    var playing = audio.play()
    if (playing) playing.catch(function () {})
  }
  function sayOnce(name) { if (!said[name]) { said[name] = true; say(name) } }
  function showVoice() {
    button.classList.toggle('off', !isOn)
    button.setAttribute('aria-label', isOn ? button.dataset.off : button.dataset.on)
    button.title = button.getAttribute('aria-label')
  }
  function settle(done) {
    cancelAnimationFrame(frame)
    var to = rest(), vx = 0, vy = 0, before = 0
    if (still.matches) { x = to.x; y = to.y; draw(); if (done) done(); return }
    // A spring in steps of 1/60 s, so it takes the same on any screen.
    ;(function step(now) {
      var ticks = before && now ? clamp(Math.round((now - before) / 16.7), 1, 60) : 1
      if (now) before = now
      while (ticks--) {
        vx = (vx + (to.x - x) * 0.07) * 0.72
        vy = (vy + (to.y - y) * 0.07) * 0.72
        x += vx; y += vy
      }
      if (Math.abs(vx) + Math.abs(vy) + Math.abs(to.x - x) + Math.abs(to.y - y) < 0.6) { x = to.x; y = to.y; draw(); if (done) done(); return }
      draw()
      frame = requestAnimationFrame(step)
    })()
  }
  function save() { keep(KEY, side + ' ' + height.toFixed(3)) }
  function greet() {
    face('happy', 1600)
    if (!still.matches) { eva.classList.remove('hop'); void eva.offsetWidth; eva.classList.add('hop') }
  }

  var kept = /^(left|right) ([\d.]+)$/.exec(recall(KEY) || '')
  if (kept) { side = kept[1]; height = clamp(parseFloat(kept[2]) || 0, 0, 1) }
  eva.hidden = false
  x = rest().x; y = rest().y
  draw()
  showVoice()
  button.hidden = false
  button.addEventListener('click', function () {
    isOn = !isOn
    keep('eva-voice', isOn ? 'on' : 'off')
    showVoice()
    if (isOn) { greet(); say('hello') } else hush()
  })

  // The splash: her thread writes the name, and then it pulls her from there to her side.
  var root = document.documentElement
  if (root.classList.contains('splashing')) {
    var ends = ['pointerdown', 'keydown', 'wheel', 'touchmove']
    var leave = function () {
      if (!root.classList.contains('splashing')) return
      clearTimeout(wait)
      ends.forEach(function (name) { removeEventListener(name, leave, true) })
      var from = document.querySelector('.splash img').getBoundingClientRect()
      x = from.left + (from.width - eva.offsetWidth) / 2
      y = from.top + (from.height - eva.offsetHeight) / 2
      root.classList.replace('splashing', 'splashed')
      settle(greet)
    }
    var wait = setTimeout(leave, 2500)
    ends.forEach(function (name) { addEventListener(name, leave, { capture: true, passive: true }) })
  }

  eva.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return
    cancelAnimationFrame(frame)
    held = { dx: e.clientX - x, dy: e.clientY - y, fromX: e.clientX, fromY: e.clientY, moved: false, turns: [], way: 0, lastX: e.clientX }
    eva.setPointerCapture(e.pointerId)
  })
  eva.addEventListener('pointermove', function (e) {
    if (!held) return
    if (!held.moved && Math.hypot(e.clientX - held.fromX, e.clientY - held.fromY) < 6) return
    if (!held.moved) { held.moved = true; eva.classList.add('held'); face('surprised'); sayOnce('grab') }
    var r = room()
    x = clamp(e.clientX - held.dx, 0, r.w - r.size)
    y = clamp(e.clientY - held.dy, 0, r.h - r.tall)
    // Four changes of direction in a second: she is being shaken.
    if (Math.abs(e.clientX - held.lastX) > 12) {
      var way = e.clientX > held.lastX ? 1 : -1
      if (way !== held.way) { held.turns.push(e.timeStamp); held.way = way }
      held.lastX = e.clientX
      held.turns = held.turns.filter(function (t) { return e.timeStamp - t < 1000 })
      if (held.turns.length > 4 && eva.dataset.face !== 'dizzy') { face('dizzy'); say('dizzy') }
    }
    draw()
  })
  function drop(e) {
    if (!held) return
    var was = held
    held = null
    eva.classList.remove('held')
    if (!was.moved) { settle(); return }
    var r = room()
    side = x + r.size / 2 < r.w / 2 ? 'left' : 'right'
    height = y / r.h
    save()
    dragged = e.timeStamp
    var isDizzy = eva.dataset.face === 'dizzy'
    settle(function () { if (isDizzy) face('dizzy', 1500); else { greet(); sayOnce('home') } })
  }
  var dragged = -1000
  eva.addEventListener('pointerup', drop)
  eva.addEventListener('pointercancel', drop)
  // A click, a tap, Enter or Space. The click that ends a drag is not one.
  eva.addEventListener('click', function (e) { if (e.timeStamp - dragged > 80) { greet(); say(['hello', 'thread', 'again'][clicks++ % 3]) } })
  eva.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') side = 'left'
    else if (e.key === 'ArrowRight') side = 'right'
    else if (e.key === 'ArrowUp') height = clamp(rest().y / innerHeight - 0.08, 0, 1)
    else if (e.key === 'ArrowDown') height = clamp(rest().y / innerHeight + 0.08, 0, 1)
    else return
    e.preventDefault()
    save()
    settle()
  })
  addEventListener('resize', function () { if (!held) { cancelAnimationFrame(frame); x = rest().x; y = rest().y; draw() } })
  addEventListener('pointermove', function (e) {
    if (held || e.pointerType === 'touch') return
    var r = room(), a = Math.atan2(e.clientY - y - r.tall * 0.6, e.clientX - x - r.size / 2)
    eyes.forEach(function (g) { g.setAttribute('transform', 'translate(' + (Math.cos(a) * 7).toFixed(1) + ' ' + (Math.sin(a) * 7).toFixed(1) + ')') })
  }, { passive: true })
  // The page tells her when a command was copied.
  document.addEventListener('eva', function (e) { if (e.detail === 'copied') { greet(); say('copied') } else face('surprised', 1600) })
})()
