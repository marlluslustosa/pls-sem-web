import { toolName } from '../document/tool.ts'
import type { T } from '../i18n.ts'

/** Endereço da página, sem o que não cabe em uma linha de comando do Windows. */
export const siteUrl = () => new URL('.', document.baseURI).href

/** Linha única para o console do R, em qualquer sistema. */
export const rOneLiner = (site: string, t: T) => `source("${site}abrir.R${t('', '?en')}")`

/**
 * Arquivo de dois cliques para o Windows: acha o R instalado e roda `abrir.R`.
 * Se um programa de 32 bits o abrir, `%ProgramFiles%` e o registro mudam de lugar;
 * daí `/reg:64` e `%ProgramW6432%`. As mensagens dele evitam acentos, porque o cmd.exe lê o arquivo na página de
 * código do computador; o resto da conversa fica com o R.
 */
export function windowsLauncher(site: string, t: T): string {
  // No arquivo .cmd, `%` se escreve `%%`. O apóstrofo fecharia o texto do R.
  const url = `${site}abrir.R${t('', '?en')}`.replace(/'/g, '%27').replace(/%/g, '%%')
  const lines = `@echo off
setlocal EnableExtensions DisableDelayedExpansion
title ${toolName(t)}
rem ${t('O R escreve em UTF-8; sem isto, os acentos dele saem trocados.', 'R writes in UTF-8; without this its accents come out wrong.')}
chcp 65001 >nul
set "SCRIPT=${url}"
set "RSCRIPT="

rem ${t('1. Onde o instalador do R registrou a pasta.', '1. Where the R installer registered its folder.')}
for %%K in ("HKCU\\Software\\R-core\\R64" "HKCU\\Software\\R-core\\R" "HKLM\\Software\\R-core\\R64" "HKLM\\Software\\R-core\\R") do call :registro %%K
rem ${t('2. Pastas habituais; fica a de maior nome.', '2. Usual folders; the last name wins.')}
for %%K in ("%ProgramW6432%\\R" "%ProgramFiles%\\R" "%LocalAppData%\\Programs\\R") do call :pasta %%K
rem ${t('3. O PATH.', '3. The PATH.')}
if not defined RSCRIPT for %%P in (Rscript.exe) do if not "%%~$PATH:P"=="" set "RSCRIPT=%%~$PATH:P"
if not defined RSCRIPT goto semr

echo ${t('Abrindo com o R deste computador. A primeira vez pode levar alguns minutos.', 'Opening with the R on this computer. The first time may take a few minutes.')}
echo ${t('Deixe esta janela aberta enquanto usa a ferramenta. Para encerrar, feche-a.', 'Keep this window open while you use the tool. Close it to quit.')}
echo.
"%RSCRIPT%" -e "source('%SCRIPT%')"
if not errorlevel 1 goto fim
if errorlevel 3 goto erro
rem ${t('Sem internet: usa o que a primeira vez deixou instalado.', 'No internet: use what the first run left installed.')}
echo.
echo ${t('Sem acesso ao site. Abrindo a copia instalada neste computador.', 'The site is out of reach. Opening the copy installed on this computer.')}
"%RSCRIPT%" -e "options(plsweb.ingles=${t('FALSE', 'TRUE')});plsweb::abrir()"
if not errorlevel 1 goto fim

:erro
echo.
echo ${t('A ferramenta fechou com erro. Confira a mensagem acima e tente de novo.', 'The tool closed with an error. Check the message above and try again.')}
pause
goto fim

:semr
echo ${t('O R ainda precisa ser instalado neste computador.', 'R still has to be installed on this computer.')}
echo ${t('O site oficial vai abrir. Instale do jeito sugerido e depois abra este arquivo de novo.', 'The official page will open. Install with the suggested options and open this file again.')}
pause
start "" "https://cran.r-project.org/bin/windows/base/"
goto fim

:registro
if defined RSCRIPT exit /b
for /f "tokens=2,*" %%A in ('reg query %1 /v InstallPath /reg:64 2^>nul') do if exist "%%B\\bin\\Rscript.exe" set "RSCRIPT=%%B\\bin\\Rscript.exe"
exit /b

:pasta
if defined RSCRIPT exit /b
for /f "delims=" %%D in ('dir /b /ad "%~1\\R-*" 2^>nul') do if exist "%~1\\%%D\\bin\\Rscript.exe" set "RSCRIPT=%~1\\%%D\\bin\\Rscript.exe"
exit /b

:fim
endlocal
`
  return lines.replace(/\r?\n/g, '\r\n')
}
