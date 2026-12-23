# Instala o que falta e abre a ferramenta no R deste computador.
#
#   source("https://endereço-do-site/abrir.R")
#
# Publicado junto com a página, em ASCII (ver frontend/scripts/prepara-webr.mjs),
# para funcionar em qualquer codificação do Windows. O endereço do site vem do
# próprio source(); `?en` no fim põe as mensagens em inglês.
local({
  origem <- NULL
  for (quadro in sys.frames()) {
    arquivo <- quadro$ofile
    if (is.character(arquivo) && grepl("abrir[.]R", arquivo[1])) origem <- arquivo[1]
  }
  ingles <- isTRUE(grepl("?en", origem, fixed = TRUE))
  diz <- function(pt, en) message(if (ingles) en else pt)
  falha <- function(pt, en) stop(if (ingles) en else pt, call. = FALSE)

  preparar <- function() {
    if (is.null(origem)) falha("Abra este arquivo com source(\"endereço/abrir.R\").", "Open this file with source(\"address/abrir.R\").")
    if (getRversion() < "4.1.0")
      falha(paste0("O R deste computador é o ", getRversion(), ". A ferramenta precisa do 4.1 ou mais novo: https://cran.r-project.org"),
            paste0("This computer has R ", getRversion(), ". The tool needs 4.1 or newer: https://cran.r-project.org"))
    site <- sub("abrir[.]R.*$", "", origem)

    # No Windows a biblioteca do R costuma ser só leitura. A pasta pessoal é a
    # que o próprio R ofereceria, mas ele só pergunta em sessão interativa.
    gravavel <- function(pasta) {
      teste <- tempfile(tmpdir = pasta); on.exit(unlink(teste))
      dir.exists(pasta) && suppressWarnings(file.create(teste))
    }
    if (!gravavel(.libPaths()[1])) {
      pessoal <- path.expand(strsplit(Sys.getenv("R_LIBS_USER"), .Platform$path.sep, fixed = TRUE)[[1]][1])
      if (is.na(pessoal) || !nzchar(pessoal)) falha("Não há pasta onde instalar pacotes do R.", "There is no folder to install R packages in.")
      dir.create(pessoal, recursive = TRUE, showWarnings = FALSE)
      .libPaths(c(pessoal, .libPaths()))
    }

    antes <- options(timeout = max(600, getOption("timeout")), install.packages.compile.from.source = "never")
    on.exit(options(antes))
    tem <- function(pacote, minima) isTRUE(tryCatch(utils::packageVersion(pacote) >= minima, error = function(e) FALSE))
    precisa <- c(seminr = "2.5.0", jsonlite = "1.7.0", httpuv = "1.6.0")
    faltam <- names(precisa)[!mapply(tem, names(precisa), precisa)]
    if (length(faltam)) {
      diz(paste0("Instalando: ", paste(faltam, collapse = ", "), ". Só na primeira vez; pode levar alguns minutos."),
          paste0("Installing: ", paste(faltam, collapse = ", "), ". First time only; it may take a few minutes."))
      repos <- getOption("repos")
      if (is.null(repos) || any(repos == "@CRAN@")) repos <- "https://cloud.r-project.org"
      utils::install.packages(faltam, lib = .libPaths()[1], repos = repos)
      ainda <- faltam[!mapply(tem, faltam, precisa[faltam])]
      if (length(ainda))
        falha(paste0("Não foi possível instalar: ", paste(ainda, collapse = ", "), ". Feche outras janelas do R e tente de novo."),
              paste0("Could not install: ", paste(ainda, collapse = ", "), ". Close other R windows and try again."))
    }

    # A versão publicada tem uma marca própria; só baixa de novo quando ela muda.
    marca <- tryCatch(suppressWarnings(readLines(paste0(site, "plsweb-versao.txt"), n = 1L, warn = FALSE)), error = function(e) NULL)
    instalada <- system.file("versao", package = "plsweb")
    atual <- nzchar(instalada) && (is.null(marca) || identical(readLines(instalada, n = 1L, warn = FALSE), marca))
    if (!atual) {
      diz("Baixando a ferramenta.", "Downloading the tool.")
      pasta <- tempfile(); dir.create(pasta); on.exit(unlink(pasta, recursive = TRUE), add = TRUE)
      pacote <- file.path(pasta, "plsweb.tar.gz")
      baixou <- tryCatch(utils::download.file(paste0(site, "plsweb.tar.gz"), pacote, mode = "wb", quiet = TRUE), error = function(e) 1L)
      if (!identical(as.integer(baixou), 0L)) falha("Não foi possível baixar a ferramenta. Confira a internet e tente de novo.", "The tool could not be downloaded. Check the connection and try again.")
      if ("plsweb" %in% loadedNamespaces()) { plsweb::fechar(); unloadNamespace("plsweb") }
      # Só código R: dispensa o Rtools.
      utils::install.packages(pacote, lib = .libPaths()[1], repos = NULL, type = "source", quiet = TRUE)
      if (!requireNamespace("plsweb", quietly = TRUE)) falha("A instalação da ferramenta falhou.", "The tool could not be installed.")
    }
    options(plsweb.ingles = ingles)
  }

  if (interactive()) {
    preparar()
    plsweb::abrir()
  } else {
    # Aberto pelo arquivo .cmd: o código de saída diz a ele o que mostrar.
    tryCatch(preparar(), error = function(e) {
      message(if (ingles) "Error: " else "Erro: ", conditionMessage(e))
      quit(save = "no", status = 3L)
    })
    plsweb::abrir()
  }
})
