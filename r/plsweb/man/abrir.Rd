\encoding{UTF-8}
\name{abrir}
\alias{abrir}
\alias{fechar}
\title{Abre a interface PLS-SEM Web com o R deste computador}
\description{
Serve a interface e os cálculos no mesmo endereço, em 127.0.0.1, com
uma chave criada a cada sessão. Outros computadores não conseguem acessar.
}
\usage{
abrir(porta = NULL, nucleos = max(1L, parallel::detectCores() - 1L, na.rm = TRUE),
      navegador = TRUE)
fechar()
}
\arguments{
\item{porta}{Porta a usar. Sem valor, usa a 27613 ou, se ocupada, outra livre.
O navegador guarda os projetos por porta.}
\item{nucleos}{Número de processos do bootstrapping.}
\item{navegador}{Abre o navegador padrão quando \code{TRUE}.}
}
\value{O endereço da sessão, de forma invisível.}
\details{
O console da interface executa código R com as mesmas permissões da sua sessão.
Não compartilhe o endereço exibido, porque ele contém a chave.
}
\examples{
if (interactive()) {
  plsweb::abrir()
}
}
