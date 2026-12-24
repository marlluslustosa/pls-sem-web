"""Gera a narração dos roteiros com a voz do Radar Científico: Kokoro, pf_dora, velocidade 0,9, local.

Uso: <python com kokoro_onnx> narrar.py <número do roteiro> [cenas a refazer, como 1 7] [--texto]
Lê ../0N-*.md. Grava ../audio/<roteiro>/NN.wav (um por cena), duracoes.json e ../audio/<roteiro>.mp3.
--texto só mostra o que será falado. KOKORO_DIR indica a pasta com o modelo e as vozes.
"""
import json, os, re, subprocess, sys
from pathlib import Path

VOZ, VELOCIDADE, IDIOMA = "pf_dora", 0.9, "pt-br"
PAUSA, PAUSA_PERGUNTA, PAUSA_CENA = 0.6, 0.7, 0.8
MODELO = Path(os.environ.get("KOKORO_DIR", Path.home() / ".venvs/tts-models"))
RAIZ = Path(__file__).resolve().parent.parent
DIGITOS = "zero um dois três quatro cinco seis sete oito nove".split()
CUSL = "cê u ésse éle"
SIGLAS = [
    (r"\bcorp_rep_data\b", "córp rép deita"), (r"\bqual_global\b", "quáu globáu"),
    (r"\bcomp_(\d)", r"comp \1"), (r"\bcusl_(\d)", CUSL + r" \1"), (r"\bqual_(\d)", r"quáu \1"),
    (r"\bPLS-SEM\b", "pê éle ésse séme"), (r"\bPLSpredict\b", "pê éle ésse predíct"), (r"\bSmartPLS\b", "ismárt pê éle ésse"),
    (r"\bPLS\b", "pê éle ésse"), (r"\bplsweb\b", "pê éle ésse uéb"), (r"\bseminr\b", "seminár"),
    (r"\bQ²predict\b", "quê dois predíct"), (r"\bR²", "érre dois"), (r"\bf²", "éfe dois"),
    (r"\bCOMP\b", "comp"), (r"\bLIKE\b", "láique"), (r"\bCUSA\b", "cusa"), (r"\bCUSL2\b", CUSL + " 2"), (r"\bCUSL\b", CUSL),
    (r"\bQUAL\b", "quáu"), (r"\bSC\b", "ésse cê"), (r"\bSWITCH\b", "suítch"), (r"\bswitching costs\b", "suítchin cósts"),
    (r"\bIMAG3\b", "imágue 3"), (r"\bImage\b", "ímagi"), (r"\bExpectation\b", "expectêichon"), (r"\bLoyalty\b", "lóialti"),
    (r"\bPI\b", "pê i"), (r"\bWTP\b", "dáblio tê pê"), (r"\bAVE\b", "á vê é"), (r"\bHTMT\b", "agá tê ême tê"),
    (r"\bVIF\b", "vê i éfe"), (r"\bRMSE\b", "érre ême ésse é"), (r"\bMAE\b", "ême á é"), (r"\bLM\b", "éle ême"),
    (r"\bCSV\b", "cê ésse vê"), (r"\bTXT\b", "tê xis tê"), (r"\bTSV\b", "tê ésse vê"), (r"\bXLSX\b", "xis éle ésse xis"),
    (r"\bXLS\b", "xis éle ésse"), (r"\bSPSS\b", "ésse pê ésse ésse"), (r"\bHTML\b", "agá tê ême éle"), (r"\bPNG\b", "pê ene gê"),
    (r"\bSVG\b", "ésse vê gê"), (r"\bODT\b", "ó dê tê"), (r"\bPDF\b", "pê dê éfe"), (r"\bABNT\b", "á bê ene tê"),
    (r"\bLibreOffice\b", "líbre ófice"), (r"\bRStudio\b", "érre istúdio"), (r"\bWindows\b", "uíndous"), (r"\bF1\b", "éfe 1"),
    (r"\bbootstrapping\b", "butistrépin"), (r"\bBootstrapping\b", "butistrépin"), (r"\bHair\b", "Rér"), (r"\bmegabytes\b", "megabáits"), (r"\bShift\b", "chift"),
    (r"\bEnter\b", "ênter"), (r"\bExcel\b", "écséu"), (r"\bControl\b", "contrôl"), (r"\b[Oo]nline\b", "onláin"),
    (r"\bFornell-Larcker\b", "Fornéu Lárquer"), (r"\bcliques\b", "cliques"), (r"\bR\b", "érre"), (r"\bC\b", "cê"),
    (r"\bvalor-p\b", "valor pê"), (r"\bValor-p\b", "Valor pê"), (r"\bp\b", "pê"), (r"\bEstatística t\b", "Estatística tê"),
    (r'"ns"', "ene ésse"), (r"\brô A\b", "rô á"), (r"\brô C\b", "rô cê"),
]


def decimal(m: re.Match) -> str:
    return f"{m[1]} vírgula " + " ".join(DIGITOS[int(d)] for d in m[2]) + (" por cento" if m[3] else "")


def falado(texto: str) -> str:
    for padrao, som in SIGLAS:
        texto = re.sub(padrao, som, texto)
    texto = re.sub(r"(\d+),(\d+)(%?)", decimal, texto)
    return re.sub(r"(\d+)%", r"\1 por cento", texto).replace("?\"", "?").replace('"', "")


def cenas(numero: str) -> tuple[str, list[str]]:
    arquivo = next(RAIZ.glob(f"0{numero}-*.md"))
    partes = re.split(r"^### Cena ", arquivo.read_text(encoding="utf-8"), flags=re.M)[1:]
    falas = []
    for parte in partes:
        linhas = [l[1:].strip() for l in parte.split("\n## ")[0].split("\n") if l.startswith(">")]
        falas.append(" ".join(l for l in linhas if l))
    return arquivo.stem, falas


def main() -> None:
    nome, falas = cenas(sys.argv[1])
    if "--texto" in sys.argv:
        print("\n".join(f"[{i:02d}] {falado(f)}" for i, f in enumerate(falas, 1)))
        return
    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro
    saida = RAIZ / "audio" / nome
    saida.mkdir(parents=True, exist_ok=True)
    kokoro = Kokoro(str(MODELO / "kokoro-v1.0.onnx"), str(MODELO / "voices-v1.0.bin"))
    refazer = {int(a) for a in sys.argv[2:] if a.isdigit()}
    duracoes, tudo, taxa = [], [], 24000
    for i, fala in enumerate(falas, 1):
        arquivo = saida / f"{i:02d}.wav"
        if refazer and i not in refazer:
            cena, taxa = sf.read(arquivo, dtype="float32")
        else:
            partes = []
            for frase in re.split(r"(?<=[.?!])\s+", falado(fala)):
                som, taxa = kokoro.create(frase, voice=VOZ, speed=VELOCIDADE, lang=IDIOMA)
                partes += [som, np.zeros(int(taxa * (PAUSA_PERGUNTA if frase.endswith("?") else PAUSA)), dtype=som.dtype)]
            cena = np.concatenate(partes)
            sf.write(arquivo, cena, taxa)
        duracoes.append(round(len(cena) / taxa, 2))
        tudo += [cena, np.zeros(int(taxa * PAUSA_CENA), dtype=cena.dtype)]
        print(nome, i, duracoes[-1], flush=True)
    (saida / "duracoes.json").write_text(json.dumps(duracoes))
    junto = saida / "tudo.wav"
    sf.write(junto, np.concatenate(tudo), taxa)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(junto), "-b:a", "96k",
                    "-metadata", "artist=Marllus Lustosa", "-metadata", f"title={nome}", str(saida.with_suffix(".mp3"))], check=True)
    junto.unlink()
    print("pronto", nome, round(sum(duracoes) / 60, 1), "min", flush=True)


if __name__ == "__main__":
    main()
