"""Ouve de volta a narração em inglês, frase a frase, e refaz as que não batem com o texto.

Uso: ~/.venvs/phonon/bin/python conferir_en.py <roteiro> [cenas] [--numeros]   (sem cenas, todas; --numeros, só frases com número)
Precisa também de faster-whisper no mesmo ambiente. Depois de usar, rode gravacao/tempos.py <roteiro> --en.
"""
import difflib, json, re, sys, tempfile
from pathlib import Path

sys.dont_write_bytecode = True
import numpy as np, ptts, soundfile as sf
from faster_whisper import WhisperModel
from narrar_en import DIGITOS, MODELO, PAUSA, RAIZ, VOZ, cenas, extenso, falado

ouvido = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=2)
ptts.set_num_threads(2)
voz = ptts.TTS(MODELO, lang="en", quant="q8")
rascunho = str(Path(tempfile.mkdtemp()) / "f.wav")


def chave(t: str) -> list[str]:
    """Palavras, com números por extenso e siglas letra a letra, iguais nas duas escritas."""
    t = t.lower().replace("²", " squared").replace("%", " percent").replace("−", " minus ").replace("coosa", "cusa")
    t = re.sub(r"(\d+),?000\b", r"\1 thousand", t)
    t = re.sub(r"(\d+)\.(\d+)", lambda m: f"{m[1]} point {' '.join(m[2])}", t)
    t = re.sub(r"(?<!\d)\d{1,3}(?!\d)", lambda m: f" {extenso(int(m[0]))} ", t)
    return re.findall(r"[a-z0-9]+", t.replace("'", ""))


NUMEROS = set(DIGITOS) | set("point hundred thousand minus".split()) | {p for n in range(10, 100) for p in extenso(n).split("-")}


def nota(som, frase: str) -> tuple[float, str]:
    # 24 para 16 kHz, que é o que o Whisper ouve: filtro passa-baixa e interpolação.
    k = np.arange(-24, 25)
    filtro = np.sinc(k * 0.62) * np.hamming(49)
    liso = np.convolve(som, filtro / filtro.sum(), "same")
    som16 = np.interp(np.arange(0, len(som), 1.5), np.arange(len(som)), liso).astype(np.float32)
    ouviu = " ".join(s.text for s in ouvido.transcribe(som16, language="en", beam_size=3)[0])
    a, b = chave(frase), chave(ouviu)
    igual = [p for p in a if p in NUMEROS] == [p for p in b if p in NUMEROS]
    return difflib.SequenceMatcher(None, "".join(a), "".join(b), autojunk=False).ratio() + (1 if igual else 0), ouviu.strip()


numero = sys.argv[1]
nome, falas = cenas(numero)
pasta = RAIZ / "audio" / nome
escolhidas = [int(a) for a in sys.argv[2:] if a.isdigit()] or range(1, len(falas) + 1)
for i in escolhidas:
    som, taxa = sf.read(pasta / f"{i:02d}.wav", dtype="float32")
    ditas = re.split(r"(?<=[.?!])\s+", falado(falas[i - 1]))
    borda = np.flatnonzero(np.diff(np.concatenate([[0], (som == 0).astype(np.int8), [0]])))
    mudos = [(a, b) for a, b in zip(borda[::2], borda[1::2]) if b - a >= taxa * (PAUSA - 0.001)]
    assert len(mudos) == len(ditas), (nome, i)
    # Primeiro a cena inteira, que é rápido; frase a frase só quando algo não bate.
    if nota(som, falado(falas[i - 1]))[0] >= 1.95:
        continue
    novo, de, mudou = [], 0, False
    for frase, (a, b) in zip(ditas, mudos):
        trecho = som[de:a]
        if "--numeros" in sys.argv and not NUMEROS.intersection(chave(frase)):
            novo += [trecho, som[a:b]]
            de = b
            continue
        melhor, ouviu = nota(trecho, frase)
        primeira = ouviu
        for k in range(6):
            if melhor >= 1.86:
                break
            voz.save(rascunho, re.sub(r"(?<=[a-z])-(?=[a-z])", ["-", " ", ", "][k % 3], frase) if " point " in frase else frase, voice=VOZ)
            outro, _t = sf.read(rascunho, dtype="float32")
            forte = np.flatnonzero(np.abs(outro) > 0.008)
            outro = outro[max(0, forte[0] - int(0.03 * taxa)): forte[-1] + int(0.08 * taxa)]
            outro[-int(0.02 * taxa):] *= np.linspace(1, 0, int(0.02 * taxa), dtype="float32")
            n, o = nota(outro, frase)
            if n > melhor:
                melhor, ouviu, trecho, mudou = n, o, outro, True
        if ouviu != primeira or melhor < 1.86:
            print(f"{numero}.{i} {melhor:.2f} | {frase}\n      antes: {primeira}\n      agora: {ouviu}", flush=True)
        novo += [trecho, som[a:b]]
        de = b
    if mudou:
        sf.write(pasta / f"{i:02d}.wav", np.concatenate(novo), taxa)
        dur = json.loads((pasta / "duracoes.json").read_text())
        dur[i - 1] = round(sum(map(len, novo)) / taxa, 2)
        (pasta / "duracoes.json").write_text(json.dumps(dur))
print(numero, "conferido", flush=True)
