/** Cartão com título e itens numerados; cada item aparece com revela(n). */
export const lista = (titulo, itens) => `<h1>${titulo}</h1><ul class="v-lista">${itens.map((x, i) => `<li data-p="${i + 1}"><b>${i + 1}</b><span>${x}</span></li>`).join('')}</ul>`
export const duas = (titulo, a, b) => `<h1>${titulo}</h1><div class="v-duas"><div class="v-caixa" data-p="1">${a}</div><div class="v-caixa" data-p="2">${b}</div></div>`
export const tabela = (titulo, cab, linhas, nota = '') => `<h1>${titulo}</h1><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map((l, i) => `<tr data-p="${i + 1}">${l.map((c, k) => (k ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</tbody></table>${nota ? `<p><small>${nota}</small></p>` : ''}`

const el = (x, y, r, s, o = '') => `<g ${o}><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.6}" fill="#e4eff0" stroke="#1f5c66" stroke-width="3"/><text x="${x}" y="${y + 8}" text-anchor="middle" font-size="24" font-weight="700">${s}</text></g>`
const seta = (x1, y1, x2, y2, o = '', c = '#1c2b33', d = '') => `<path ${o} d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="4" stroke-dasharray="${d}" marker-end="url(#pt)" fill="none"/>`
const defs = '<defs><marker id="pt" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1c2b33"/></marker></defs>'
export const desenho = { el, seta, defs, svg: (w, h, s) => `<svg viewBox="0 0 ${w} ${h}" style="width:100%;max-height:560px">${defs}${s}</svg>`, caixa: (x, y, w, s, o = '') => `<g ${o}><rect x="${x}" y="${y}" width="${w}" height="46" rx="7" fill="#fff" stroke="#9aa8ae" stroke-width="2"/><text x="${x + w / 2}" y="${y + 31}" text-anchor="middle" font-size="21">${s}</text></g>` }
