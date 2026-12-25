# Referência do teste de Hausman, da congruência e da contribuição do mediador.
# Uso: Rscript r/testes/gera_golden_extras.R (na raiz do repositório)
suppressPackageStartupMessages({ library(seminr); library(seminrExtras); library(jsonlite) })
d <- as.data.frame(corp_rep_data); d[d == -99] <- NA
x <- d[, c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))]
for (j in names(x)) x[[j]][is.na(x[[j]])] <- mean(x[[j]], na.rm = TRUE)
mm <- constructs(composite("c1", multi_items("comp_", 1:3)), composite("c2", multi_items("like_", 1:3)), composite("c3", single_item("cusa")), composite("c4", multi_items("cusl_", 1:3)))
m <- suppressMessages(estimate_pls(x, mm, relationships(paths(c("c1", "c2"), "c3"), paths("c3", "c4"))))
S <- as.data.frame(m$construct_scores)
haus <- function(S) { S$r <- resid(lm(c3 ~ c1 + c2, S)); unname(coef(lm(c4 ~ c3 + r, S))[2:3]) }
B <- sapply(1:200, function(i) { set.seed(123 + i); haus(S[sample(nrow(S), replace = TRUE), ]) })
f <- anova(lm(c3 ~ 1, S), lm(c3 ~ c1 + c2, S))$F[2]
# Conferência com o cSEM, sem a correção de atenuação, como no PLS padrão.
modelo <- "c3 ~ c1 + c2\nc4 ~ c3\nc1 =~ comp_1 + comp_2 + comp_3\nc2 =~ like_1 + like_2 + like_3\nc3 =~ cusa\nc4 =~ cusl_1 + cusl_2 + cusl_3"
z <- cSEM::csem(x, modelo, .disattenuate = FALSE, .approach_paths = "2SLS", .instruments = list(c4 = c("c1", "c2")), .tolerance = 1e-9, .iter_max = 500)
print(haus(S)); print(cSEM::testHausman(z, .R = 200, .seed = 1))
cong <- congruence(m)$congruence
# Mediador: um só sorteio, com a mesma divisão nas duas predições.
itens <- paste0("cusl_", 1:3)
sub <- seminrExtras:::build_isolated_sub_model(m, "c1", "c3", "c4")
erro <- function(tec) { set.seed(123); summary(predict_pls(sub, technique = tec, noFolds = 10, reps = 1))$PLS_out_of_sample["RMSE", itens] }
out <- list(data = unname(lapply(x, function(v) v)), hausman = list(value = haus(S), sd = apply(B, 1, sd), f = f), congruence = unname(cong), pcm = list(without = unname(erro(predict_EA)), using = unname(erro(predict_DA))))
print(cong); str(out$pcm)
writeLines(toJSON(out, digits = NA, auto_unbox = TRUE), "frontend/tests/golden/_extras.json")
