# Testa a API sem navegador: regras de acesso e uma estimação do livro.
library(plsweb)
motor <- plsweb:::.carrega_motor()
atender <- plsweb:::.atender(motor, "segredo", 9999L, 1L)
pedir <- function(rota, corpo = "{}", chave = "segredo", host = "127.0.0.1:9999", metodo = "POST")
  atender(list(HTTP_HOST = host, PATH_INFO = paste0("/api/", rota), REQUEST_METHOD = metodo, HTTP_X_PLSWEB_CHAVE = chave,
               rook.input = list(read = function() charToRaw(corpo))))
stopifnot(pedir("estado")$status == 200L, pedir("estado", chave = "outra")$status == 403L, pedir("estado", chave = NULL)$status == 403L,
          pedir("estado", host = "exemplo.com")$status == 403L, pedir("estado", metodo = "GET")$status == 405L, pedir("nada")$status == 404L)
x <- seminr::corp_rep_data; itens <- c(paste0("comp_", 1:3), paste0("like_", 1:3), "cusa", paste0("cusl_", 1:3))
corpo <- jsonlite::toJSON(list(action = "estimate", engine = "local", data = lapply(unname(as.list(x[itens])), function(v) ifelse(v == -99, NA, v)),
  spec = list(indicators = paste0("x", 1:10), constructs = list(list(id = "c1", mode = "A", items = paste0("x", 1:3)), list(id = "c2", mode = "A", items = paste0("x", 4:6)),
    list(id = "c3", mode = "A", items = list("x7")), list(id = "c4", mode = "A", items = paste0("x", 8:10))), interactions = list(),
    paths = list(c("c1", "c3"), c("c2", "c3"), c("c1", "c4"), c("c2", "c4"), c("c3", "c4")), scheme = "path", missing = "mean", maxIterations = 300, stopCriterion = 7)),
  auto_unbox = TRUE, na = "null", digits = NA)
r <- jsonlite::fromJSON(pedir("executar", corpo)$body)
stopifnot(r$ok, abs(r$result$r2[3] - 0.295) < 5e-4, abs(r$result$r2[4] - 0.562) < 5e-4)
# A chave não pode mexer na semente do usuário.
set.seed(1); a <- runif(1); set.seed(1); invisible(plsweb:::.nova_chave()); stopifnot(identical(a, runif(1)), nchar(plsweb:::.nova_chave()) == 48)
