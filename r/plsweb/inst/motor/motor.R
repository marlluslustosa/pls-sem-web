# Motor estatístico do PLS-SEM Web.
#
# Este arquivo é o mesmo no navegador (webR) e no R local (plsweb::abrir()).
# Recebe e devolve texto JSON no contrato de frontend/src/contract/engine.ts.
# Constructos chegam como c1, c2, ...; interações como i1, i2, ...; indicadores
# como x1, x2, .... Os nomes digitados pelo usuário nunca são avaliados.

suppressPackageStartupMessages(library(seminr))

.pw_na <- function(v) { v <- as.numeric(v); v[!is.finite(v)] <- NA; v }

.pw_ler <- function(json) .pw_montar(jsonlite::fromJSON(json, simplifyVector = FALSE))

# Constructos de ordem superior em dois estágios, como higher_composite(): no
# primeiro, as dimensões tomam o lugar deles; no segundo, os escores das
# dimensões são os seus indicadores.
.pw_dois_estagios <- function(pedido) {
  s <- pedido$spec; dims <- vapply(s$dimensions, function(d) d$id, "")
  partes <- list(); for (k in s$constructs) if (k$items[[1]] %in% dims) partes[[k$id]] <- unlist(k$items)
  abre <- function(id) if (is.null(partes[[id]])) id else partes[[id]]
  termos <- vapply(s$interactions, function(i) i$id, "")
  baixo <- pedido; baixo$spec$dimensions <- NULL; baixo$spec$interactions <- list()
  baixo$spec$constructs <- c(Filter(function(k) !(k$id %in% names(partes)), s$constructs), s$dimensions)
  baixo$spec$paths <- unlist(lapply(Filter(function(p) !(p[[1]] %in% termos), s$paths), function(p)
    unlist(lapply(abre(p[[1]]), function(a) lapply(abre(p[[2]]), function(b) list(a, b))), recursive = FALSE)), recursive = FALSE)
  baixo <- .pw_montar(baixo)
  itens <- unlist(lapply(s$constructs, function(k) unlist(k$items)))
  sobe <- function(dados) {
    mod <- .pw_estimar(baixo, dados)
    list(modelo = mod, dados = cbind(dados, as.data.frame(mod$construct_scores[, dims, drop = FALSE]))[, itens, drop = FALSE])
  }
  alto <- pedido; alto$spec$dimensions <- NULL; alto$spec$indicators <- as.list(itens); alto$data <- unname(as.list(sobe(baixo$dados)$dados))
  c(.pw_montar(alto), list(baixo = baixo, sobe = sobe, itensBaixo = unlist(lapply(s$dimensions, function(d) unlist(d$items))),
                          donoBaixo = rep(dims, lengths(lapply(s$dimensions, `[[`, "items")))))
}

.pw_montar <- function(pedido) {
  s <- pedido$spec
  if (length(s$dimensions)) return(.pw_dois_estagios(pedido))
  dados <- as.data.frame(lapply(pedido$data, function(col)
    vapply(col, function(v) if (is.null(v)) NA_real_ else as.numeric(v), numeric(1))))
  names(dados) <- unlist(s$indicators)
  itens <- unlist(lapply(s$constructs, function(k) unlist(k$items)))
  dados <- dados[, itens, drop = FALSE]
  if (identical(s$missing, "casewise")) dados <- stats::na.omit(dados)
  rownames(dados) <- seq_len(nrow(dados))
  medidos <- vapply(s$constructs, function(k) k$id, "")
  # O seminr exige que a interação se chame "iv*moderador".
  inter <- vapply(s$interactions, function(i) paste0(i$iv, "*", i$moderator), "")
  names(inter) <- vapply(s$interactions, function(i) i$id, "")
  nomes <- c(stats::setNames(medidos, medidos), inter)
  # A predição usa sempre o PLS comum: o consistente corrige parâmetros, não escores.
  consistente <- isTRUE(s$consistent) && !identical(pedido$action, "predict")
  medida <- do.call(constructs, c(
    lapply(s$constructs, function(k) if (consistente && k$mode == "A" && length(k$items) > 1) reflective(k$id, unlist(k$items)) else
      composite(k$id, unlist(k$items), weights = if (k$mode == "B" && length(k$items) > 1) mode_B else mode_A)),
    lapply(s$interactions, function(i)
      interaction_term(iv = i$iv, moderator = i$moderator, method = two_stage, weights = mode_A))))
  estrutura <- do.call(relationships, lapply(s$paths, function(p)
    paths(from = nomes[[p[[1]]]], to = nomes[[p[[2]]]])))
  c(pedido[setdiff(names(pedido), c("spec", "data"))], list(
    dados = dados, itens = itens, dono = rep(medidos, lengths(lapply(s$constructs, `[[`, "items"))),
    medidos = medidos, ids = names(nomes), nomes = unname(nomes), medida = medida, estrutura = estrutura,
    modoB = vapply(s$constructs, function(k) k$mode == "B" && length(k$items) > 1, NA),
    consistente = consistente,
    ponderacao = switch(s$scheme, factorial = path_factorial, centroid = .pw_centroide, path_weighting),
    maxIt = s$maxIterations, parada = s$stopCriterion))
}

# Esquema centroide: só o sinal da correlação entre constructos vizinhos.
.pw_centroide <- function(smMatrix, construct_scores, dependant, paths_matrix) sign(path_factorial(smMatrix, construct_scores, dependant, paths_matrix))

.pw_estimar <- function(m, dados = m$dados) {
  mod <- suppressWarnings(suppressMessages(estimate_pls(
    data = dados, measurement_model = m$medida, structural_model = m$estrutura,
    inner_weights = m$ponderacao, maxIt = m$maxIt, stopCriterion = m$parada)))
  # Com constructos reflective(), o seminr padroniza o termo de interação; aqui ele
  # volta à escala do produto dos escores, a mesma do PLS comum.
  if (m$consistente) for (k in setdiff(m$nomes, m$medidos)) mod$path_coef[k, ] <- mod$path_coef[k, ] / stats::sd(mod$construct_scores[, k])
  mod
}

# Raiz do rho_A dos constructos corrigidos no PLS consistente; 1 nos demais.
.pw_raiz <- function(m, mod) {
  v <- stats::setNames(rep(1, length(m$nomes)), m$nomes)
  if (m$consistente) v[m$medidos] <- sqrt(seminr:::rho_A(mod, m$medidos)[, 1])
  v
}

.pw_total <- function(b) { s <- b; p <- b; while (any(p != 0)) { p <- p %*% b; s <- s + p }; s }

# Matriz como lista de linhas, para o jsonlite não reduzir dimensões.
.pw_linhas <- function(x) lapply(seq_len(nrow(x)), function(i) .pw_na(x[i, ]))

.pw_json <- function(x) as.character(jsonlite::toJSON(x, auto_unbox = TRUE, digits = NA, na = "null", null = "null"))

.pw_seminr <- function(m) {
  mod <- .pw_estimar(m); r <- suppressWarnings(suppressMessages(summary(mod)))
  n <- m$nomes; nc <- length(n); med <- m$medidos; itens <- m$itens
  vazio <- matrix(NA_real_, nc, nc, dimnames = list(n, n))
  existe <- vazio; existe[] <- FALSE; existe[mod$smMatrix[, c("source", "target"), drop = FALSE]] <- TRUE
  cam <- mod$path_coef[n, n]; tot <- .pw_total(cam); cam[existe == 0] <- NA; tot[tot == 0] <- NA
  por_item <- function(x) vapply(seq_along(itens), function(i) x[itens[i], m$dono[i]], 0)
  endo <- unique(mod$smMatrix[, "target"]); r2 <- r2a <- stats::setNames(rep(NA_real_, nc), n)
  r2[endo] <- mod$rSquared["Rsq", endo]; r2a[endo] <- mod$rSquared["AdjRsq", endo]
  f2 <- vazio; f <- unclass(r$fSquare); f2[rownames(f), colnames(f)] <- f; f2[existe == 0] <- NA
  conf <- unclass(r$reliability); pega <- function(col) {
    v <- stats::setNames(rep(NA_real_, nc), n)
    ok <- med[!m$modoB & vapply(med, function(k) sum(m$dono == k) > 1, NA)]
    v[ok] <- conf[ok, col]; unname(v) }
  h <- vazio; hs <- unclass(seminr:::HTMT(mod)); h[rownames(hs), colnames(hs)] <- hs
  for (a in seq_len(nc)) for (b in seq_len(nc)) if (a < b && is.na(h[a, b])) h[a, b] <- h[b, a]
  h[lower.tri(h, TRUE)] <- NA; h[!(n %in% med), ] <- NA; h[, !(n %in% med)] <- NA
  vi <- unlist(unname(lapply(med, function(k) unclass(r$validity$vif_items[[k]])[itens[m$dono == k]])))
  va <- vazio; for (k in endo) { v <- unlist(r$vif_antecedents[[k]])
    ant <- mod$smMatrix[mod$smMatrix[, "target"] == k, "source"]; va[ant, k] <- if (length(ant) == 1) 1 else v[ant] }
  esc <- mod$construct_scores[, n]; raiz <- .pw_raiz(m, mod)
  cc <- stats::cor(esc) / outer(raiz, raiz); diag(cc) <- 1
  cruz <- sweep(stats::cor(mod$data[, itens], esc), 2, raiz, "/")
  if (m$consistente) { for (i in seq_along(itens)) cruz[i, m$dono[i]] <- mod$outer_loadings[itens[i], m$dono[i]]
    for (k in endo) { ant <- mod$smMatrix[mod$smMatrix[, "target"] == k, "source"]; va[ant, k] <- diag(solve(cc[ant, ant, drop = FALSE])) } }
  list(engine = m$engine, engineVersion = paste("seminr", utils::packageVersion("seminr")),
       n = nrow(mod$data), iterations = mod$iterations, converged = mod$weightDiff < 10^-m$parada,
       ids = as.list(m$ids), indicators = as.list(itens),
       weights = .pw_na(por_item(mod$outer_weights)), loadings = .pw_na(por_item(mod$outer_loadings)),
       crossLoadings = .pw_linhas(cruz),
       paths = .pw_linhas(cam), totalEffects = .pw_linhas(tot), r2 = .pw_na(r2), r2adj = .pw_na(r2a), f2 = .pw_linhas(f2),
       alpha = .pw_na(pega("alpha")), rhoA = .pw_na(pega("rhoA")), rhoC = .pw_na(pega("rhoC")), ave = .pw_na(pega("AVE")),
       htmt = .pw_linhas(h), constructCorrelations = .pw_linhas(cc),
       vifItems = .pw_na(vi), vifInner = .pw_linhas(va))
}

# Uma subamostra do bootstrap, na ordem de bootstrapLayout() do núcleo.
.pw_vetor <- function(m, mod) {
  n <- m$nomes; b <- mod$path_coef[n, n]; tot <- .pw_total(b)
  existe <- alcanca <- matrix(0, length(n), length(n), dimnames = list(n, n))
  existe[mod$smMatrix[, c("source", "target"), drop = FALSE]] <- 1; alcanca <- .pw_total(existe) > 0
  h <- unclass(seminr:::HTMT(mod)); med <- m$medidos
  hv <- unlist(lapply(seq_along(med), function(i) lapply(seq_along(med), function(j) if (i < j) {
    v <- h[med[i], med[j]]; if (is.na(v)) h[med[j], med[i]] else v })))
  por_item <- function(x) vapply(seq_along(m$itens), function(i) x[m$itens[i], m$dono[i]], 0)
  endo <- n[n %in% mod$smMatrix[, "target"]]
  unname(c(t(b)[t(existe) == 1], t(tot)[t(alcanca)], por_item(mod$outer_weights), por_item(mod$outer_loadings),
           hv, mod$rSquared["Rsq", endo]))
}
# Pesos e cargas dos indicadores das dimensões, no primeiro estágio.
.pw_vetor_baixo <- function(m, mod) {
  um <- function(x) vapply(seq_along(m$itensBaixo), function(i) x[m$itensBaixo[i], m$donoBaixo[i]], 0)
  unname(c(um(mod$outer_weights), um(mod$outer_loadings)))
}

.pw_subamostra <- function(i, m) {
  set.seed(m$seed + i)
  linhas <- sample.int(nrow(m$dados), replace = TRUE)
  if (!is.null(m$baixo)) return(tryCatch({
    a <- m$sobe(m$baixo$dados[linhas, , drop = FALSE])
    c(.pw_vetor(m, .pw_estimar(m, a$dados)), .pw_vetor_baixo(m, a$modelo))
  }, error = function(e) NULL))
  tryCatch(.pw_vetor(m, .pw_estimar(m, m$dados[linhas, , drop = FALSE])), error = function(e) NULL)
}

# `aplicar` permite que o R local distribua as subamostras em vários núcleos.
.pw_bootstrap <- function(m, aplicar = lapply) {
  r <- aplicar(seq(m$from, m$to), .pw_subamostra, m = m)
  tam <- max(0L, lengths(r)); list(rows = lapply(r, function(v) if (is.null(v)) rep(NA_real_, tam) else .pw_na(v)))
}

# PLSpredict com as estimações do seminr. A predição em si é feita aqui porque,
# no seminr 2.5.0, `reps` repete a mesma divisão e o termo de interação entra
# fora da escala do seu coeficiente.
.pw_predizer <- function(m) {
  inteiro <- .pw_estimar(m); n <- nrow(inteiro$data); nomes <- m$nomes; itens <- m$itens
  X <- as.matrix(inteiro$data); esc <- inteiro$construct_scores[, nomes]
  esc <- sweep(esc, 2, apply(esc, 2, stats::sd), "/")
  sm <- inteiro$smMatrix; endo <- nomes[nomes %in% sm[, "target"]]; exo <- setdiff(nomes, endo)
  prod <- function(k) if (k %in% m$medidos) itens[m$dono == k] else paste0(k, "_intxn")
  # A regressão linear usa os indicadores das dimensões, e não os escores delas.
  brutos <- function(k) { v <- prod(k); if (is.null(m$baixo) || !any(v %in% m$donoBaixo)) v else unlist(lapply(v, function(d) m$itensBaixo[m$donoBaixo == d])) }
  ant <- lapply(stats::setNames(endo, endo), function(k) nomes[nomes %in% sm[sm[, "target"] == k, "source"]])
  ordem <- exo; while (length(ordem) < length(nomes)) for (k in setdiff(endo, ordem)) if (all(ant[[k]] %in% ordem)) ordem <- c(ordem, k)
  alvos <- unlist(lapply(endo, prod)); zero <- function(cols) matrix(0, n, length(cols), dimnames = list(NULL, cols))
  pls <- lm_ <- base <- zero(alvos); pe <- be <- zero(endo)
  inter <- setdiff(nomes, m$medidos); primeiro <- m
  if (length(inter)) {
    primeiro$medida <- m$medida[!grepl("interaction", names(m$medida))]
    primeiro$estrutura <- m$estrutura[!(m$estrutura[, "source"] %in% inter), , drop = FALSE] }
  alto <- !is.null(m$baixo); escoresBaixo <- if (alto) unique(m$donoBaixo) else character()
  if (alto) XB <- as.matrix(.pw_estimar(m$baixo)$data)[, m$baixo$itens, drop = FALSE]
  set.seed(m$seed); grupos <- cut(seq_len(n), breaks = m$folds, labels = FALSE)
  for (rep in seq_len(m$reps)) { ordemLinhas <- sample(n, n, replace = FALSE)
    for (g in seq_len(m$folds)) {
      teste <- ordemLinhas[grupos == g]; treino <- ordemLinhas[grupos != g]
      # O primeiro estágio também é refeito só com o treino.
      if (alto) {
        mb <- .pw_estimar(m$baixo, as.data.frame(XB[treino, , drop = FALSE])); ib <- colnames(XB)
        X[, escoresBaixo] <- sweep(sweep(XB, 2, mb$meanData[ib]), 2, mb$sdData[ib], "/") %*% mb$outer_weights[ib, escoresBaixo, drop = FALSE] }
      mod <- .pw_estimar(m, as.data.frame(X[treino, itens, drop = FALSE]))
      dp <- apply(mod$construct_scores[, nomes], 2, stats::sd); B <- mod$path_coef[nomes, nomes] * dp
      Z <- sweep(sweep(X[teste, itens, drop = FALSE], 2, mod$meanData[itens]), 2, mod$sdData[itens], "/")
      S <- Z %*% mod$outer_weights[itens, nomes, drop = FALSE]
      if (length(inter)) {
        p1 <- .pw_estimar(primeiro, as.data.frame(X[treino, itens, drop = FALSE])); S1 <- Z %*% p1$outer_weights[itens, , drop = FALSE]
        for (k in inter) { par <- strsplit(k, "*", fixed = TRUE)[[1]]; col <- paste0(k, "_intxn")
          S[, k] <- (S1[, par[1]] * S1[, par[2]] - mod$meanData[[col]]) / mod$sdData[[col]] } }
      P <- S; fonte <- S
      for (k in ordem) if (k %in% endo) P[, k] <- (if (m$technique == "direct") fonte else P)[, ant[[k]], drop = FALSE] %*% B[ant[[k]], k]
      pe[teste, ] <- pe[teste, ] + P[, endo]
      be[teste, ] <- be[teste, ] + rep(colMeans(esc[treino, endo, drop = FALSE]), each = length(teste))
      for (k in endo) { ys <- prod(k)
        carga <- mod$outer_loadings[ys, k]
        pls[teste, ys] <- pls[teste, ys] + sweep(sweep(outer(P[, k], carga), 2, mod$sdData[ys], "*"), 2, mod$meanData[ys], "+")
        xs <- unlist(lapply(if (m$technique == "direct") ant[[k]] else exo, brutos)); XR <- if (alto) cbind(X, XB[, setdiff(colnames(XB), colnames(X)), drop = FALSE]) else X
        co <- stats::lm.fit(cbind(1, XR[treino, xs, drop = FALSE]), X[treino, ys, drop = FALSE])$coefficients
        co <- as.matrix(co); co[is.na(co)] <- 0
        lm_[teste, ys] <- lm_[teste, ys] + cbind(1, XR[teste, xs, drop = FALSE]) %*% co
        base[teste, ys] <- base[teste, ys] + rep(colMeans(X[treino, ys, drop = FALSE]), each = length(teste)) } } }
  r <- m$reps; erro <- function(v, p) list(rmse = sqrt(mean((v - p)^2)), mae = mean(abs(v - p)))
  q2 <- function(v, p, b) 1 - sum((v - p)^2) / sum((v - b)^2)
  list(engine = m$engine, folds = m$folds, reps = m$reps, technique = m$technique, seed = m$seed,
       items = lapply(setdiff(alvos, escoresBaixo), function(i) { a <- erro(X[, i], pls[, i] / r); b <- erro(X[, i], lm_[, i] / r)
         list(indicator = i, construct = m$dono[match(i, itens)], q2 = q2(X[, i], pls[, i] / r, base[, i] / r),
              plsRmse = a$rmse, plsMae = a$mae, lmRmse = b$rmse, lmMae = b$mae) }),
       constructs = lapply(endo, function(k) { a <- erro(esc[, k], pe[, k] / r)
         list(construct = m$ids[match(k, nomes)], q2 = q2(esc[, k], pe[, k] / r, be[, k] / r), rmse = a$rmse, mae = a$mae) }))
}

# Descreve um modelo do seminr para ser desenhado na tela.
plsweb_descrever <- function(obj, ingles = FALSE) {
  if (!inherits(obj, "seminr_model")) stop(if (ingles) "The object is not a seminr PLS model." else "O objeto não é um modelo PLS do seminr.")
  mm <- obj$mmMatrix; sm <- obj$smMatrix; k <- unique(mm[, "construct"]); k <- k[!grepl("*", k, fixed = TRUE)]
  tipos <- vapply(k, function(x) mm[mm[, "construct"] == x, "type"][1], "")
  if (any(tipos == "C")) stop(if (ingles) "reflective() (PLSc) constructs cannot be drawn yet." else "Constructos reflective() (PLSc) ainda não podem ser desenhados.")
  # Dimensões de higher_composite() ficam no modelo do primeiro estágio.
  alto <- k[tipos %in% c("HOCA", "HOCB")]; dims <- unname(mm[mm[, "construct"] %in% alto, "measurement"])
  if (length(alto)) { m1 <- obj$first_stage_model$mmMatrix; mm <- unique(rbind(mm, m1[m1[, "construct"] %in% dims, , drop = FALSE])); k <- unique(c(k, dims))
    tipos <- vapply(k, function(x) mm[mm[, "construct"] == x, "type"][1], "") }
  it <- setdiff(unique(c(sm[, "source"])), k); usados <- setdiff(mm[mm[, "construct"] %in% k, "measurement"], dims)
  list(constructs = lapply(k, function(x) {
         partes <- as.list(unname(mm[mm[, "construct"] == x, "measurement"]))
         c(list(name = x, mode = if (tipos[[x]] %in% c("B", "HOCB")) "B" else "A", items = if (x %in% alto) list() else partes), if (x %in% alto) list(dimensions = partes)) }),
       paths = unname(lapply(which(!(sm[, "source"] %in% it)), function(i) list(sm[[i, "source"]], sm[[i, "target"]]))),
       interactions = unname(lapply(which(sm[, "source"] %in% it), function(i) {
         p <- strsplit(sm[[i, "source"]], "*", fixed = TRUE)[[1]]; list(iv = p[1], moderator = p[2], target = sm[[i, "target"]]) })),
       columns = lapply(unname(usados), function(x) list(name = x, values = .pw_na(obj$rawdata[[x]]))))
}

# Console: avalia o código do usuário com `dados` e `modelo` disponíveis, como no
# R interativo. Um erro no meio não descarta a saída anterior.
plsweb_console <- function(json) {
  .pw_json(tryCatch({
    p <- jsonlite::fromJSON(json, simplifyVector = FALSE)
    amb <- new.env(parent = globalenv()); ingles <- identical(p$lang, "en")
    num <- function(col) vapply(col, function(v) if (is.null(v)) NA_real_ else as.numeric(v), numeric(1))
    dados <- as.data.frame(lapply(p$columns, function(k) num(k$values)))
    names(dados) <- vapply(p$columns, function(k) k$name, ""); amb$dados <- amb$mydata <- dados
    if (!is.null(p$spec)) amb$modelo <- amb$model <- tryCatch(.pw_estimar(.pw_ler(json)), error = function(e) NULL)
    antes <- amb$modelo; ultimo <- NULL
    # Gráficos não aparecem no console; sem isto, o R local criaria Rplots.pdf.
    if (R.version$os != "emscripten") { grDevices::pdf(NULL); on.exit(grDevices::dev.off(), add = TRUE) }
    saida <- utils::capture.output(tryCatch(withCallingHandlers(
      for (e in parse(text = p$code, encoding = "UTF-8")) {
        r <- withVisible(eval(e, amb))
        if (inherits(r$value, "seminr_model")) ultimo <- r$value
        if (r$visible) print(r$value)
      },
      message = function(m) { cat(conditionMessage(m)); invokeRestart("muffleMessage") },
      warning = function(w) { cat(if (ingles) "Warning:" else "Aviso:", conditionMessage(w), "\n"); invokeRestart("muffleWarning") }),
      error = function(e) cat(if (ingles) "Error:" else "Erro:", conditionMessage(e), "\n")))
    novo <- if (!is.null(amb$modelo) && inherits(amb$modelo, "seminr_model") && !identical(amb$modelo, antes)) amb$modelo else if (!identical(ultimo, antes)) ultimo
    desenho <- if (!is.null(novo)) tryCatch(plsweb_descrever(novo, ingles), error = function(e) { saida <<- c(saida, conditionMessage(e)); NULL })
    list(ok = TRUE, result = list(output = paste(saida, collapse = "\n"), model = desenho))
  }, error = function(e) list(ok = FALSE, error = conditionMessage(e))))
}

# Ponto de entrada: texto JSON com `action`, `spec` e `data`.
plsweb_executar <- function(json, aplicar = lapply) {
  .pw_json(tryCatch({
    m <- .pw_ler(json)
    list(ok = TRUE, result = switch(m$action, estimate = c(.pw_seminr(m), if (!is.null(m$baixo)) list(lower = .pw_seminr(m$baixo))), bootstrap = .pw_bootstrap(m, aplicar),
                                    predict = .pw_predizer(m), stop("ação desconhecida")))
  }, error = function(e) list(ok = FALSE, error = conditionMessage(e))))
}
