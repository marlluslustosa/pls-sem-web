# Referências para setas ausentes (lmerTest e piecewiseSEM) e setas invertíveis (lavaan). Rodar na raiz do projeto.
suppressMessages({library(lme4); library(lmerTest); library(seminr); library(piecewiseSEM); library(lavaan)})
set.seed(4); mb <- mobi; esc <- sample(1:25, nrow(mb), TRUE); a <- rnorm(25)
for (v in c("CUSA1", "CUSA2", "CUSA3", "CUSL1", "CUSL2", "CUSL3")) mb[[v]] <- mb[[v]] + a[esc]
v <- list(I = paste0("IMAG", 1:5), E = paste0("CUEX", 1:3), S = paste0("CUSA", 1:3), L = paste0("CUSL", 1:3))
pm <- estimate_pls(mb, do.call(constructs, Map(function(k, i) composite(k, i), names(v), v)), relationships(paths("I", "E"), paths("E", "S"), paths("S", "L")))
sc <- data.frame(pm$construct_scores, esc = factor(esc)); ctl <- lmerControl(optimizer = "bobyqa", optCtrl = list(rhoend = 1e-10), calc.derivs = FALSE, check.conv.singular = "ignore")
um <- function(f) { k <- coef(summary(lmer(f, sc, control = ctl))); k[nrow(k), c(1, 5)] }
m <- rbind(IS = um(S ~ E + I + (1 | esc)), IL = um(L ~ S + I + (1 | esc)), EL = um(L ~ S + I + E + (1 | esc)))
p <- psem(lmer(E ~ I + (1 | esc), sc), lmer(S ~ E + (1 | esc), sc), lmer(L ~ S + (1 | esc), sc))
print(m); print(suppressWarnings(dSep(p, .progressBar = FALSE))); C <- suppressWarnings(fisherC(p, .progressBar = FALSE)); print(C)
r <- list(dados = as.list(mb[unlist(v)]), escola = esc, b = unname(m[, 1]), p = unname(m[, 2]), C = -2 * sum(log(m[, 2])), pacote = as.list(C))
# Setas invertíveis: qui-quadrado do desenho e do desenho com cada seta virada.
n <- 400; a1 <- rnorm(n); b1 <- .5 * a1 + rnorm(n); c1 <- .4 * a1 + .3 * b1 + rnorm(n); d1 <- .5 * c1 + .2 * a1 + rnorm(n); D <- data.frame(a = a1, b = b1, c = c1, d = d1)
qui <- function(l) { f <- sapply(split(l[, 1], l[, 2]), paste, collapse = "+"); o <- setdiff(letters[1:4], names(f)); o <- intersect(o, l); w <- unique(c(l)); s <- c(paste(names(f), "~", f), if (length(o) > 1) apply(combn(o, 2), 2, paste, collapse = " ~~ "))
  ends <- setdiff(names(f), l[, 1]); if (length(ends) > 1) s <- c(s, apply(combn(ends, 2), 2, function(x) paste0(x[1], " ~~ 0*", x[2]))); g <- lavaan::sem(paste(s, collapse = "\n"), D, fixed.x = FALSE); unname(c(fitMeasures(g, c("chisq", "df")))) }
# Desenho com volta não conta: a ferramenta não aceita.
volta <- function(l) { while (nrow(l)) { k <- l[, 1] %in% l[, 2]; if (all(k)) return(TRUE); l <- l[k, , drop = FALSE] }; FALSE }
des <- list(c("a", "b", "b", "c"), c("a", "b", "a", "c", "b", "c"), c("a", "c", "b", "c"), c("a", "c", "b", "c", "a", "d", "b", "d", "c", "d"), c("a", "c", "b", "c", "c", "d"), c("a", "b", "b", "c", "c", "d"), c("a", "b", "a", "c", "b", "d", "c", "d"))
r$invertiveis <- lapply(des, function(x) { l <- matrix(x, ncol = 2, byrow = TRUE); q0 <- qui(l)
  vira <- sapply(seq_len(nrow(l)), function(i) { k <- l; k[i, ] <- rev(k[i, ]); if (volta(k)) return(FALSE); q <- try(qui(k), silent = TRUE); !inherits(q, "try-error") && q[2] == q0[2] && abs(q[1] - q0[1]) < 1e-3 })
  list(setas = lapply(seq_len(nrow(l)), function(i) l[i, ]), vira = as.list(vira)) }); str(lapply(r$invertiveis, function(x) paste(sapply(x$setas, paste, collapse = ">"), unlist(x$vira))))
jsonlite::write_json(r, "frontend/tests/golden/_setas.json", digits = NA, auto_unbox = TRUE)
