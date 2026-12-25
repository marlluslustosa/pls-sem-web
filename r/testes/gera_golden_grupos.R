# Referências da comparação de grupos: seminr::estimate_pls_mga e cSEM.
# Uso: Rscript r/testes/gera_golden_grupos.R (na raiz do repositório)
suppressPackageStartupMessages({ library(seminr); library(jsonlite) })
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
itens <- c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))
x <- d[, itens]
grupo <- ifelse(d$servicetype == 1, 1, 2)
ord <- order(grupo)
mm <- constructs(composite("c1", itens[1:3]), composite("c2", itens[4:6]), composite("c3", single_item("cusa")), composite("c4", itens[8:10]))
sm <- relationships(paths(c("c1", "c2"), c("c3", "c4")), paths("c3", "c4"))
m <- suppressMessages(estimate_pls(x, mm, sm))
nb <- 200
g <- suppressMessages(estimate_pls_mga(m, grupo == 1, nboot = nb, seed = 123, cores = 2))
rot <- as.data.frame(unclass(g))[, c("source", "target", "group1_beta", "group2_beta", "diff", "pls_mga_p")]
# cSEM: MICOM e testes de diferença. Média no lugar dos ausentes, com os dois grupos juntos, porque o cSEM não a faz.
y <- x; for (j in seq_along(y)) y[[j]][is.na(y[[j]])] <- mean(y[[j]], na.rm = TRUE)
z <- as.data.frame(scale(y)); z$g <- factor(grupo)
modelo <- "c3 ~ c1 + c2\nc4 ~ c1 + c2 + c3\nc1 <~ comp_1+comp_2+comp_3\nc2 <~ like_1+like_2+like_3\nc3 <~ cusa\nc4 <~ cusl_1+cusl_2+cusl_3"
estima <- function(dados) suppressWarnings(cSEM::csem(dados, modelo, .id = "g", .PLS_weight_scheme_inner = "path", .PLS_modes = "modeA", .tolerance = 1e-9, .iter_max = 1000, .disattenuate = FALSE))
cs <- estima(z)
micom <- suppressWarnings(cSEM::testMICOM(cs, .R = 499, .seed = 1, .verbose = FALSE))
mgd <- suppressWarnings(cSEM::testMGD(cs, .approach_mgd = c("Chin", "Nitzl"), .R_permutation = 499, .R_bootstrap = 499, .seed = 1, .verbose = FALSE, .handle_inadmissibles = "drop"))
saida <- list(
  data = unname(lapply(x, function(v) v)), complete = unname(lapply(y, function(v) v)), member = grupo, seminr = rot, nboot = nb,
  micom = list(c = as.list(micom$Step2$Test_statistic[[1]]), pc = as.list(micom$Step2$P_value$none[[1]]), mean = as.list(micom$Step3$Mean$Test_statistic[[1]]), pmean = as.list(micom$Step3$Mean$P_value$none[[1]]),
    var = as.list(micom$Step3$Var$Test_statistic[[1]]), pvar = as.list(micom$Step3$Var$P_value$none[[1]])),
  mgd = list(diff = as.list(mgd$Chin$Test_statistic[[1]]), chin = as.list(mgd$Chin$P_value$none[[1]]), nitzl = as.list(mgd$Nitzl$P_value$none[[1]])))
writeLines(toJSON(saida, digits = NA, auto_unbox = TRUE, na = "null"), "frontend/tests/golden/_grupos.json")
print(rot); str(saida$micom); str(saida$mgd)
