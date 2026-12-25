suppressPackageStartupMessages(library(cSEM)); src <- "frontend/tests/golden/"
f <- function(n, sat) { g <- jsonlite::fromJSON(paste0(src, n, ".json"), simplifyVector = FALSE); s <- g$spec
 d <- as.data.frame(lapply(g$data, function(k) vapply(k, function(v) if (is.null(v)) NA_real_ else as.numeric(v), 0))); names(d) <- unlist(s$indicators); for (j in names(d)) d[is.na(d[[j]]), j] <- mean(d[[j]], na.rm = TRUE)
 txt <- c(vapply(s$constructs, function(k) paste(k$id, if (k$mode == "B" && length(k$items) > 1) "<~" else "=~", paste(unlist(k$items), collapse = "+")), ""), vapply(s$paths, function(p) paste(p[[2]], "~", p[[1]]), ""))
 r <- csem(d, paste(txt, collapse = "\n"), .disattenuate = FALSE); o <- testOMF(r, .R = 300, .seed = 1, .alpha = c(.01, .05), .saturated = sat, .handle_inadmissibles = "ignore"); q <- o$Critical_value
 list(name = n, saturated = sat, samples = 300, srmr = unname(q["SRMR", c("95%", "99%")]), dUls = unname(q["dL", c("95%", "99%")]), dG = unname(q["dG", c("95%", "99%")] * log(10)^2)) }
i <- as.integer(commandArgs(TRUE)); cat(jsonlite::toJSON(f(c("corp-simples", "sorteado-01")[(i - 1) %/% 2 + 1], i %% 2 == 1), auto_unbox = TRUE, digits = NA))
