local({p<-asNamespace("parallel"); set<-function(n,f){unlockBinding(n,p); assign(n,f,p); lockBinding(n,p)}
 set("clusterExport",function(...) invisible()); set("stopCluster",function(...) invisible()); set("parSapply",function(cl=NULL,X,FUN,...,simplify=TRUE,USE.NAMES=TRUE,chunk.size=NULL) sapply(X,FUN,...,simplify=simplify,USE.NAMES=USE.NAMES))})
utils::assignInNamespace("setup_parallel_cluster",function(cores=NULL) NULL,"seminr")
