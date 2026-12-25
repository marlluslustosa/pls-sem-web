suppressPackageStartupMessages(library(haven)); a <- commandArgs(TRUE)[1]
set.seed(1); n <- 60
d <- data.frame(item_1 = sample(1:5, n, TRUE), renda = round(rnorm(n, 2000.5, 300), 2), um_nome_de_variavel_bem_longo = sample(-3:300, n, TRUE), cidade = sample(c("São Paulo", "Açaí", "", "Uberlândia de Minas Gerais"), n, TRUE), dia = as.Date("2024-02-28") + 0:(n - 1), longo = strrep(sample(c("ação ", "b"), n, TRUE), 80))
d$renda[c(3, 7)] <- NA; d$item_1[5] <- 99
s <- d; s$item_1 <- labelled_spss(as.numeric(s$item_1), c(Discordo = 1, Concordo = 5, "NS/NR" = 99), na_values = 99, label = "Item um"); s$um_nome_de_variavel_bem_longo <- labelled_spss(as.numeric(s$um_nome_de_variavel_bem_longo), na_range = c(-3, 0))
write_sav(s, file.path(a, "b.sav"), compress = "byte"); write_sav(s, file.path(a, "n.sav"), compress = "none"); write_sav(s, file.path(a, "z.zsav"), compress = "zsav")
for (v in c(8, 12, 13, 14, 15)) write_dta(if (v < 13) d[names(d) != "longo"] else d, file.path(a, paste0("v", v, ".dta")), version = v, strl_threshold = 100)
r <- d; r$dia <- format(r$dia); r$cidade[r$cidade == ""] <- NA
jsonlite::write_json(as.list(r), file.path(a, "esperado.json"), na = "null", digits = NA)
writexl::write_xlsx(list(Dados = d, Outra = data.frame(x = 1:3)), file.path(a, "p.xlsx"))
