# Pacotes R compilados para WebAssembly

Cópias de <https://repo.r-wasm.org/bin/emscripten/contrib/4.6/>, obtidas em 23/12/2026. Ficam aqui porque aquele repositório guarda só a versão mais recente, e os resultados precisam ser reproduzíveis.

| Arquivo | Versão | Licença | Código-fonte | SHA-256 |
|---|---|---|---|---|
| `seminr_2.5.0.tgz` | 2.5.0 | GPL-3 | <https://cran.r-project.org/package=seminr> | `2cb8d06d6d787146042c9d31d28006d916815cd3ba756dab3c603b96143163ea` |
| `jsonlite_2.0.0.tgz` | 2.0.0 | MIT | <https://cran.r-project.org/package=jsonlite> | `35df0622339690661adc69521caab76a7b54e3a2f39b4b0d53832d2be3ccd5ea` |

As dependências do `seminr` usadas só em gráficos e CB-SEM (DiagrammeR, lavaan) não são incluídas; o `seminr` carrega sem elas.

## Índice `PACKAGES.rds`

Ao trocar a versão de um pacote, refaça o índice nesta pasta:

```r
m <- cbind(Package = c("seminr", "jsonlite"), Version = c("2.5.0", "2.0.0"))
saveRDS(m, "PACKAGES.rds", version = 2)
```
