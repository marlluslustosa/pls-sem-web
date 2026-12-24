"""Gera a narração em inglês: Phonon 31M (gradium/phonon-31m-en, Apache 2.0), voz Harper, local.

Uso: ~/.venvs/phonon/bin/python narrar_en.py <número do roteiro> [cenas a refazer, como 1 7] [--texto]
Lê ../en/0N-*.md. Grava ../en/audio/<roteiro>/NN.wav (um por cena), duracoes.json e ../en/audio/<roteiro>.mp3.
Preparar uma vez: uv venv --python 3.12 ~/.venvs/phonon && uv pip install --python ~/.venvs/phonon/bin/python ptts numpy soundfile
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path

VOZ, MODELO = "Harper", "hf://gradium/phonon-31m-en"
PAUSA, PAUSA_PERGUNTA, PAUSA_CENA = 0.5, 0.6, 0.8
RAIZ = Path(__file__).resolve().parent.parent / "en"
# Pausa a mais, em segundos, antes da frase: tempo para a tela acompanhar. (roteiro, cena): {começo da frase: segundos}
ESPERA = {
    ("3", 3): {"coosa comes": 3.0},
    ("4", 10): {"In formative ones": 2.0},
    ("4", 11): {"The path came out": 4.8},
    ("4", 13): {"In the path coefficients": 2.2},
    ("7", 8): {"The interaction term": 3.8},
    ("7", 12): {"The H T M T between": 2.0},
    ("8", 3): {"The screen comes": 2.0, "The tool opens it": 1.6},
}
DIGITOS = "zero one two three four five six seven eight nine".split()
SIGLAS = [
    (r"\bcorp_rep_data\b", "corp rep data"), (r"\bmydata\b", "my data"), (r"\bqual_global\b", "qual global"),
    (r"\bcomp_(\d)", r"comp \1"), (r"\bcusl_(\d)", r"C U S L \1"), (r"\bqual_(\d)", r"qual \1"),
    (r"\bPLS-SEM\b", "P L S sem"), (r"\bPLSpredict\b", "P L S predict"), (r"\bSmartPLS\b", "Smart P L S"),
    (r"\bPLS\b", "P L S"), (r"\bplsweb\b", "P L S web"), (r"\bseminr\b", "seminar"),
    (r"\bQ²predict\b", "Q squared predict"), (r"\bR²", "R squared"), (r"\bf²", "F squared"),
    (r"\bCOMP\b", "comp"), (r"\bLIKE\b", "like"), (r"\bCUSA\b", "coosa"), (r"\bCUSL2\b", "C U S L 2"), (r"\bCUSL\b", "C U S L"),
    (r"\bQUAL\b", "qual"), (r"\bSC\b", "S C"), (r"\bSWITCH\b", "switch"), (r"\bIMAG3\b", "image 3"),
    (r"\bPI\b", "P I"), (r"\bWTP\b", "W T P"), (r"\bAVE\b", "A V E"), (r"\bHTMT\b", "H T M T"), (r"\bVIF\b", "V I F"),
    (r"\bRMSE\b", "R M S E"), (r"\bMAE\b", "M A E"), (r"\bLM\b", "L M"), (r"\bCSV\b", "C S V"), (r"\bTXT\b", "T X T"),
    (r"\bTSV\b", "T S V"), (r"\bXLSX\b", "X L S X"), (r"\bXLS\b", "X L S"), (r"\bSPSS\b", "S P S S"), (r"\bHTML\b", "H T M L"),
    (r"\bPNG\b", "P N G"), (r"\bSVG\b", "S V G"), (r"\bODT\b", "O D T"), (r"\bPDF\b", "P D F"), (r"\bABNT\b", "A B N T"),
    (r"\bLibreOffice\b", "Libre Office"), (r"\bRStudio\b", "R Studio"), (r"\bF1\b", "F 1"), (r'"ns"', "N S"), (r"\bp\b", "P"), (r"\bt statistic\b", "T statistic"),
]


def decimal(m: re.Match) -> str:
    """Casas ligadas por hífen: soltas, a voz às vezes come ou troca um algarismo."""
    return f"{extenso(int(m[1]))} point " + "-".join(DIGITOS[int(d)] for d in m[2]) + (" percent" if m[3] else "")


def extenso(n: int) -> str:
    """Inteiros até 999: em algarismos, a voz às vezes erra (344, 71)."""
    if n < 20:
        return (DIGITOS + "ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split())[n]
    if n < 100:
        return "twenty thirty forty fifty sixty seventy eighty ninety".split()[n // 10 - 2] + (f"-{DIGITOS[n % 10]}" if n % 10 else "")
    return f"{DIGITOS[n // 100]} hundred" + (f" {extenso(n % 100)}" if n % 100 else "")


def falado(texto: str) -> str:
    for padrao, som in SIGLAS:
        texto = re.sub(padrao, som, texto)
    texto = re.sub(r"(\d+)\.(\d+)(%?)", decimal, texto)
    texto = re.sub(r"(\d+)%", r"\1 percent", texto).replace('"', "")
    return re.sub(r"(?<![\w.,])\d{1,3}(?!\w|[.,]\d)", lambda m: extenso(int(m[0])), texto)


def espera(numero: str, cena: int, frase: str) -> float:
    return next((s for inicio, s in ESPERA.get((numero, cena), {}).items() if frase.startswith(inicio)), 0.0)


def cenas(numero: str) -> tuple[str, list[str]]:
    arquivo = next(RAIZ.glob(f"0{numero}-*.md"))
    falas = []
    for parte in re.split(r"^### Scene ", arquivo.read_text(encoding="utf-8"), flags=re.M)[1:]:
        linhas = [l[1:].strip() for l in parte.split("\n## ")[0].split("\n") if l.startswith(">")]
        falas.append(" ".join(l for l in linhas if l))
    return arquivo.stem, falas


def main() -> None:
    nome, falas = cenas(sys.argv[1])
    if "--texto" in sys.argv:
        print("\n".join(f"[{i:02d}] {falado(f)}" for i, f in enumerate(falas, 1)))
        return
    import numpy as np, ptts, soundfile as sf
    ptts.set_num_threads(2)
    voz = ptts.TTS(MODELO, lang="en", quant="q8")
    saida = RAIZ / "audio" / nome
    saida.mkdir(parents=True, exist_ok=True)
    refazer = {int(a) for a in sys.argv[2:] if a.isdigit()}
    rascunho = Path(tempfile.mkdtemp()) / "frase.wav"

    def diz(frase: str):
        """Uma frase, sem o silêncio das pontas. Refaz se o ritmo sair fora do normal (corte ou repetição)."""
        melhor = None
        for _ in range(4):
            voz.save(str(rascunho), frase, voice=VOZ)
            som, taxa = sf.read(rascunho, dtype="float32")
            forte = np.flatnonzero(np.abs(som) > 0.008)
            som = som[max(0, forte[0] - int(0.03 * taxa)): forte[-1] + int(0.08 * taxa)]
            rampa = int(0.02 * taxa)
            som[-rampa:] *= np.linspace(1, 0, rampa, dtype="float32")
            ritmo = len(frase) / (len(som) / taxa)
            if melhor is None or abs(ritmo - 14.5) < abs(melhor[2] - 14.5):
                melhor = (som, taxa, ritmo)
            if len(frase) < 25 or 9 < ritmo < 21:
                break
        return melhor[:2]

    duracoes, tudo, taxa = [], [], 24000
    for i, fala in enumerate(falas, 1):
        arquivo = saida / f"{i:02d}.wav"
        if refazer and i not in refazer:
            cena, taxa = sf.read(arquivo, dtype="float32")
        else:
            partes = []
            for frase in re.split(r"(?<=[.?!])\s+", falado(fala)):
                som, taxa = diz(frase)
                if a_mais := espera(sys.argv[1], i, frase):
                    partes.append(np.zeros(int(taxa * a_mais), dtype="float32"))
                partes += [som, np.zeros(int(taxa * (PAUSA_PERGUNTA if frase.endswith("?") else PAUSA)), dtype="float32")]
            cena = np.concatenate(partes)
            sf.write(arquivo, cena, taxa)
        duracoes.append(round(len(cena) / taxa, 2))
        tudo += [cena, np.zeros(int(taxa * PAUSA_CENA), dtype="float32")]
    (saida / "duracoes.json").write_text(json.dumps(duracoes))
    junto = saida / "tudo.wav"
    sf.write(junto, np.concatenate(tudo), taxa)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(junto), "-b:a", "96k",
                    "-metadata", "artist=Marllus Lustosa", "-metadata", f"title={nome}", str(saida.with_suffix(".mp3"))], check=True)
    junto.unlink()
    print("pronto", nome, round(sum(duracoes) / 60, 1), "min", flush=True)


if __name__ == "__main__":
    main()
