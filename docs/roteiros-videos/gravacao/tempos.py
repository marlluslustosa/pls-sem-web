"""Descobre em que instante de cada cena cada palavra é dita. Grava audio/<roteiro>/falas.json e video/<roteiro>.srt.

Cada frase do áudio termina em silêncio exato (zeros) posto por narrar.py; daí saem início e fim.
Dentro da frase, a posição da palavra é proporcional ao texto falado.
Uso: <python com soundfile> tempos.py <número> [--en]
"""
import json, re, sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "narracao"))
import numpy as np, soundfile as sf
if "--en" in sys.argv:
    from narrar_en import PAUSA, RAIZ, cenas, falado
else:
    from narrar import PAUSA, RAIZ, cenas, falado

nome, falas = cenas(sys.argv[1])
saida = []
for i, fala in enumerate(falas, 1):
    som, taxa = sf.read(RAIZ / "audio" / nome / f"{i:02d}.wav", dtype="float32")
    frases = [m for m in re.split(r'(?<=[.?!])(?="?\s)', fala)]
    frases = [f for f in frases if f.strip(' "')]
    ditas = [f for f in re.split(r"(?<=[.?!])\s+", falado(fala)) if f]
    assert len(frases) == len(ditas), (nome, i, len(frases), len(ditas))
    fins, k, zeros = [], 0, np.concatenate([[0], (som == 0).astype(np.int8), [0]])
    borda = np.flatnonzero(np.diff(zeros))
    trechos = [(a, b) for a, b in zip(borda[::2], borda[1::2]) if b - a >= taxa * (PAUSA - 0.001)]
    assert len(trechos) == len(ditas), (nome, i, "silêncios", len(trechos), len(ditas))
    marcas, legendas, inicio, base = [], [], 0.0, 0
    for frase, dita, (a, b) in zip(frases, ditas, trechos):
        # O silêncio pode começar antes, na cauda da voz: o fim da pausa é que é exato.
        fim = b / taxa
        voz = a / taxa - inicio
        for m in re.finditer(r"\S+", frase):
            antes = len(falado(frase[: m.start()]).strip()) / max(1, len(dita))
            marcas.append([base + m.start(), round(inicio + min(1, antes) * voz, 2)])
        legendas.append([round(inicio, 2), round(inicio + voz, 2), frase.strip().lstrip('" ')])
        base += len(frase)
        inicio = fim
    saida.append({"texto": "".join(frases), "marcas": marcas, "legendas": legendas})
(RAIZ / "audio" / nome / "falas.json").write_text(json.dumps(saida, ensure_ascii=False))
print(nome, len(saida), "cenas", sum(len(s["legendas"]) for s in saida), "frases")
