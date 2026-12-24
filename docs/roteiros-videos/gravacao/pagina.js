// Roda dentro da página: cursor visível, anel de destaque e cartões. Nada disto existe na ferramenta.
(() => {
  if (window.top !== window || window.__video) return
  const css = `
  .v-cursor{position:fixed;z-index:2147483647;left:0;top:0;width:30px;height:30px;pointer-events:none;filter:drop-shadow(0 2px 3px rgb(0 0 0/.45))}
  .v-onda{position:fixed;z-index:2147483646;width:14px;height:14px;margin:-7px;border-radius:50%;border:4px solid #f08c00;pointer-events:none;animation:v-onda .55s ease-out forwards}
  @keyframes v-onda{to{transform:scale(4);opacity:0}}
  .v-anel{position:fixed;z-index:2147483600;border:3.5px solid #f08c00;border-radius:9px;box-shadow:0 0 0 4px rgb(240 140 0/.22);pointer-events:none;transition:opacity .2s}
  .v-cartao{position:fixed;inset:0;z-index:2147483500;background:#f3f6f6;color:#0d2f34;font:26px/1.45 'IBM Plex Sans',sans-serif;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:34px;padding:50px 90px;pointer-events:none;animation:v-entra .35s ease-out}
  .v-cartao.sai{opacity:0;transition:opacity .3s}
  @keyframes v-entra{from{opacity:0}}
  .v-cartao h1{font:700 50px/1.12 'Bricolage Grotesque Variable','IBM Plex Sans',sans-serif;letter-spacing:-.02em;margin:0;text-align:center;max-width:1150px}
  .v-cartao h2{font:700 32px/1.2 'Bricolage Grotesque Variable','IBM Plex Sans',sans-serif;margin:0}
  .v-cartao p{margin:0}
  .v-cartao small{font-size:19px;color:#55646c}
  .v-cartao [data-p]{opacity:0;transform:translateY(12px);transition:opacity .45s,transform .45s}
  .v-cartao [data-p].on{opacity:1;transform:none}
  .v-cartao g[data-p],.v-cartao svg [data-p]{transform:none}
  .v-lista{display:grid;gap:20px;margin:0;padding:0;list-style:none;width:min(1100px,100%)}
  .v-lista li{display:grid;grid-template-columns:64px 1fr;gap:22px;align-items:center;background:#fff;border-radius:14px;padding:18px 26px;box-shadow:0 2px 10px rgb(28 43 51/.08)}
  .v-lista li>b{display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:#1f5c66;color:#fff;font-size:26px}
  .v-duas{display:grid;grid-template-columns:1fr 1fr;gap:40px;width:100%;max-width:1250px}
  .v-caixa{background:#fff;border-radius:18px;padding:30px 34px;box-shadow:0 2px 10px rgb(28 43 51/.08);display:grid;gap:16px;align-content:start}
  .v-cartao table{border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 2px 10px rgb(28 43 51/.08);font-size:25px}
  .v-cartao th,.v-cartao td{padding:13px 30px;border-bottom:1px solid #d5dcdf;text-align:right}
  .v-cartao th:first-child,.v-cartao td:first-child{text-align:left}
  .v-cartao thead th{background:#1f5c66;color:#fff}
  .v-cartao .ruim{color:#a02c22;font-weight:700}.v-cartao .bom{color:#22684a;font-weight:700}.v-cartao .lar{color:#b45f00;font-weight:700}
  .v-cartao code{font-family:'IBM Plex Mono',monospace;background:#e4eff0;padding:2px 10px;border-radius:6px}
  .v-cartao s{text-decoration-color:#a02c22;text-decoration-thickness:4px}
  .v-cartao svg text{font-family:'IBM Plex Sans',sans-serif;fill:#0d2f34}
  .v-faixa{position:fixed;z-index:2147483550;left:50%;top:58px;transform:translateX(-50%);background:#0d2f34;color:#fff;font:600 22px 'IBM Plex Sans',sans-serif;padding:12px 28px;border-radius:999px;pointer-events:none;box-shadow:0 6px 24px rgb(0 0 0/.3)}
  `
  const V = (window.__video = { aneis: [], cartao: null, faixa: null })
  const el = (c) => { const d = document.createElement('div'); d.className = c; document.documentElement.append(d); return d }
  const monta = () => {
    const st = document.createElement('style'); st.textContent = css; document.documentElement.append(st)
    const c = el('v-cursor')
    c.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 2l15 11.5-6.6.9 3.8 7.1-3.1 1.6-3.7-7.2L4 20.5z" fill="#fff" stroke="#111" stroke-width="1.5"/></svg>'
    const [x0, y0] = JSON.parse(sessionStorage.getItem('v-xy') ?? '[720,420]')
    V.cursor = c
    const vai = (x, y) => { c.style.opacity = 1; c.style.transform = `translate(${x - 5}px,${y - 2}px)`; sessionStorage.setItem('v-xy', JSON.stringify([x, y])) }
    vai(x0, y0)
    for (const e of ['mousemove', 'dragover', 'drag']) addEventListener(e, (m) => (m.clientX || m.clientY) && vai(m.clientX, m.clientY), true)
    addEventListener('mousedown', (m) => { const o = el('v-onda'); o.style.left = m.clientX + 'px'; o.style.top = m.clientY + 'px'; setTimeout(() => o.remove(), 600) }, true)
    const segue = () => {
      for (const a of V.aneis) {
        const r = a.alvo.isConnected ? a.alvo.getBoundingClientRect() : null
        a.anel.style.opacity = r && r.width ? 1 : 0
        if (r) Object.assign(a.anel.style, { left: r.x - 7 + 'px', top: r.y - 6 + 'px', width: r.width + 14 + 'px', height: r.height + 12 + 'px' })
      }
      requestAnimationFrame(segue)
    }
    segue()
  }
  // Câmera: amplia a página em volta do que está sendo falado.
  const cam = { k: 1, x: 0, y: 0 }
  const aplica = (k, x, y) => { Object.assign(cam, { k, x, y }); Object.assign(document.body.style, { transformOrigin: '0 0', transition: 'transform .55s cubic-bezier(.4,0,.2,1)', transform: k === 1 ? 'none' : `matrix(${k},0,0,${k},${x},${y})` }) }
  V.real = (e) => { // posição sem a ampliação, mesmo no meio do movimento
    const m = new DOMMatrix(getComputedStyle(document.body).transform), r = e.getBoundingClientRect()
    return { x: (r.x - m.e) / m.a, y: (r.y - m.f) / m.a, w: r.width / m.a, h: r.height / m.a }
  }
  V.foca = (alvos) => {
    const e = alvos[0], r = alvos.map(V.real)
    const nome = e.closest('table') && e.closest('tr')?.cells[0] // o nome da linha fica sempre à vista
    const todos = nome ? [...r, V.real(nome)] : r, x0 = Math.min(...todos.map((q) => q.x)), y0 = Math.min(...r.map((q) => q.y)), w = Math.max(...todos.map((q) => q.x + q.w)) - x0, h = Math.max(...r.map((q) => q.y + q.h)) - y0
    const quer = e.closest('.v-cartao') ? 1 : e.closest('.canvas .react-flow__viewport') ? 1.6 : e.closest('table, .report-body, .hypotheses, .label-options, .panel.right') ? 1.4 : e.closest('[role=dialog]') ? 1.3 : 1
    let k = Math.min(quer, (innerWidth - 90) / w, (innerHeight - 110) / h); if (k < 1.12) k = 1
    const lim = (v, a) => Math.min(0, Math.max(a * (1 - k), v))
    aplica(k, lim(innerWidth / 2 - k * (x0 + w / 2), innerWidth), lim(innerHeight / 2 - k * (y0 + h / 2), innerHeight))
    return { x: k * r[0].x + cam.x, y: k * r[0].y + cam.y, w: k * r[0].w, h: k * r[0].h }
  }
  V.abreCamera = () => { const z = cam.k !== 1; if (z) aplica(1, 0, 0); return z }
  V.limpa = () => { V.aneis.forEach((a) => a.anel.remove()); V.aneis = [] }
  V.anel = (alvo) => { V.aneis.push({ alvo, anel: el('v-anel') }) }
  V.abre = (html) => { const troca = !!V.cartao; V.cartao?.remove(); V.limpa(); V.abreCamera(); V.cartao = el('v-cartao'); V.cartao.innerHTML = html; if (troca) V.cartao.style.animation = 'none'; V.cursor.style.opacity = 0 }
  V.revela = (n) => V.cartao?.querySelectorAll('[data-p]').forEach((e) => +e.dataset.p <= n && e.classList.add('on'))
  V.fecha = () => { const c = V.cartao; V.cartao = null; V.cursor.style.opacity = 1; if (c) { c.classList.add('sai'); setTimeout(() => c.remove(), 320) } }
  V.aviso = (t) => { V.faixa?.remove(); V.faixa = t ? el('v-faixa') : null; if (t) V.faixa.textContent = t }
  if (document.documentElement) monta(); else addEventListener('DOMContentLoaded', monta)
})()
