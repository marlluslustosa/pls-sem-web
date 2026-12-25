"""Grava os totais já calculados na planilha (LibreOffice) e a autoria."""
import subprocess, tempfile, zipfile, pathlib
p = pathlib.Path(__file__).with_name('plano-recursos-pls.xlsx')
with tempfile.TemporaryDirectory() as d:
    subprocess.run(['libreoffice','--headless','--convert-to','xlsx:Calc MS Excel 2007 XML','--outdir',d,str(p)], check=True, capture_output=True)
    with zipfile.ZipFile(pathlib.Path(d)/p.name) as a, zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED) as b:
        for i in a.infolist():
            t = a.read(i)
            if i.filename == 'docProps/core.xml':
                t = t.replace(b'</cp:coreProperties>', '<dc:creator>Marllus Lustosa</dc:creator><cp:lastModifiedBy>Marllus Lustosa</cp:lastModifiedBy></cp:coreProperties>'.encode())
            b.writestr(i, t)
