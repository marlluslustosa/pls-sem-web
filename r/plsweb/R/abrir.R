# Estado da sessão: um servidor por vez.
.sessao <- new.env(parent = emptyenv())

# Chave aleatória sem tocar no gerador do usuário: a semente dele pode estar em uso.
.nova_chave <- function() {
  if (file.exists("/dev/urandom")) {
    con <- file("/dev/urandom", "rb", raw = TRUE); on.exit(close(con))
    return(paste(format(readBin(con, "raw", 24)), collapse = ""))
  }
  tinha <- exists(".Random.seed", envir = globalenv(), inherits = FALSE)
  antes <- if (tinha) get(".Random.seed", envir = globalenv())
  on.exit(if (tinha) assign(".Random.seed", antes, envir = globalenv())
          else if (exists(".Random.seed", envir = globalenv(), inherits = FALSE)) rm(".Random.seed", envir = globalenv()))
  set.seed(NULL)
  paste(format(as.hexmode(sample.int(256, 24, replace = TRUE) - 1L), width = 2), collapse = "")
}

.carrega_motor <- function() {
  # Mesmo arquivo que roda no navegador.
  motor <- new.env(parent = globalenv())
  sys.source(system.file("motor", "motor.R", package = "plsweb", mustWork = TRUE), envir = motor, keep.source = FALSE)
  motor
}

# Os processos paralelos só abrem quando um bootstrap os pede.
.aplicar <- function(nucleos) {
  function(X, FUN, ...) {
    if (nucleos < 2 || length(X) < 2) return(lapply(X, FUN, ...))
    if (is.null(.sessao$cluster)) {
      cl <- parallel::makePSOCKcluster(nucleos)
      parallel::clusterCall(cl, function(caminhos) { .libPaths(caminhos); suppressPackageStartupMessages(library(seminr)); NULL }, .libPaths())
      .sessao$cluster <- cl
    }
    parallel::parLapply(.sessao$cluster, X, FUN, ...)
  }
}

.resposta <- function(status, corpo) {
  list(status = status, headers = list("Content-Type" = "application/json; charset=utf-8", "Cache-Control" = "no-store", "X-Content-Type-Options" = "nosniff"), body = corpo)
}

.atender <- function(motor, chave, porta, nucleos) {
  aplicar <- .aplicar(nucleos)
  donos <- paste0(c("127.0.0.1", "localhost"), ":", porta)
  negado <- function(status, texto) .resposta(status, sprintf('{"ok":false,"error":"%s"}', texto))
  function(req) {
    # Host conferido contra redirecionamento de DNS; a chave vai em cabeçalho
    # próprio, que outro site não consegue enviar sem permissão desta API.
    if (!isTRUE(req$HTTP_HOST %in% donos)) return(negado(403L, "endereço não permitido"))
    if (!startsWith(req$PATH_INFO, "/api/")) return(negado(404L, "não encontrado"))
    if (!identical(req$REQUEST_METHOD, "POST")) return(negado(405L, "use POST"))
    if (!identical(req$HTTP_X_PLSWEB_CHAVE, chave)) return(negado(403L, "chave inválida; abra de novo com plsweb::abrir()"))
    corpo <- rawToChar(req$rook.input$read()); Encoding(corpo) <- "UTF-8"
    saida <- tryCatch(switch(sub("^/api/", "", req$PATH_INFO),
      estado = as.character(jsonlite::toJSON(list(ok = TRUE, result = list(
        r = as.character(getRversion()), seminr = as.character(utils::packageVersion("seminr")), cores = nucleos)), auto_unbox = TRUE)),
      executar = motor$plsweb_executar(corpo, aplicar),
      console = motor$plsweb_console(corpo),
      NULL),
      error = function(e) as.character(jsonlite::toJSON(list(ok = FALSE, error = conditionMessage(e)), auto_unbox = TRUE)))
    if (is.null(saida)) negado(404L, "não encontrado") else .resposta(200L, enc2utf8(saida))
  }
}

# Fora da faixa que o Linux e o Windows sorteiam para conexões.
.porta_padrao <- 27613L

abrir <- function(porta = NULL, nucleos = max(1L, parallel::detectCores() - 1L, na.rm = TRUE), navegador = TRUE) {
  fechar()
  nucleos <- max(1L, as.integer(nucleos))
  pagina <- system.file("app", package = "plsweb")
  if (!nzchar(pagina)) stop("Este pacote foi montado sem a interface. Baixe o plsweb.tar.gz pela própria ferramenta (menu R, R local).")
  chave <- .nova_chave(); motor <- .carrega_motor()
  servir <- function(p) httpuv::startServer("127.0.0.1", p, list(
    call = .atender(motor, chave, p, nucleos),
    # Os arquivos saem por outra linha de execução: a página responde mesmo com o R ocupado.
    staticPaths = list("/" = httpuv::staticPath(pagina, indexhtml = TRUE, fallthrough = TRUE), "/api" = httpuv::excludeStaticPath())))
  if (is.null(porta)) {
    # O navegador guarda os projetos por endereço, e a porta faz parte dele. Por
    # isso a preferência é sempre a mesma porta; outra, só se estiver ocupada.
    porta <- .porta_padrao
    .sessao$servidor <- tryCatch(suppressWarnings(servir(porta)), error = function(e) NULL)
    if (is.null(.sessao$servidor)) {
      porta <- httpuv::randomPort(min = 20000L, max = 48000L, host = "127.0.0.1")
      message(if (isTRUE(getOption("plsweb.ingles")))
        paste0("Port ", .porta_padrao, " is busy; using ", porta, ". Projects saved on the usual port are not shown in this session.")
      else paste0("A porta ", .porta_padrao, " está ocupada; usando a ", porta, ". Os projetos salvos na porta habitual não aparecem nesta sessão."))
    }
  }
  porta <- as.integer(porta)
  if (is.null(.sessao$servidor)) .sessao$servidor <- servir(porta)
  endereco <- sprintf("http://127.0.0.1:%d/?chave=%s", porta, chave)
  # Quem abre pelo site em inglês recebe as mensagens em inglês (ver r/abrir.R).
  ingles <- isTRUE(getOption("plsweb.ingles"))
  message(if (ingles) "PLS-SEM Web is open at " else "PLS-SEM Web aberto em ", endereco)
  message(if (ingles) "Only this computer has access. To quit: " else "Só este computador tem acesso. Para encerrar: ",
          if (interactive()) "plsweb::fechar()" else if (ingles) "close this window or press Ctrl+C" else "feche esta janela ou pressione Ctrl+C")
  if (isTRUE(navegador)) utils::browseURL(endereco)
  if (!interactive()) {
    on.exit(fechar())
    # Ctrl+C é a forma normal de encerrar, não um erro.
    tryCatch(repeat httpuv::service(1000), interrupt = function(e) NULL)
  }
  invisible(endereco)
}

fechar <- function() {
  if (!is.null(.sessao$cluster)) try(parallel::stopCluster(.sessao$cluster), silent = TRUE)
  if (!is.null(.sessao$servidor)) try(httpuv::stopServer(.sessao$servidor), silent = TRUE)
  .sessao$cluster <- .sessao$servidor <- NULL
  invisible(NULL)
}

.onUnload <- function(libpath) fechar()
