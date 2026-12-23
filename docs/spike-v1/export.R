suppressMessages({source("model.R")}); m<-m_e; cs<-m$constructs; d<-m$rawdata[,m$mmVariables]
P<-matrix(0,length(cs),length(cs),dimnames=list(cs,cs)); for(i in seq_len(nrow(m$smMatrix))) P[m$smMatrix[i,"source"],m$smMatrix[i,"target"]]<-1
it<-lapply(cs,function(c) seminr:::construct_items(m$mmMatrix,c)); modeB<-cs %in% c("QUAL","PERF","CSOR","ATTR")
r<-lapply(1:60,function(i){set.seed(123+i); b<-suppressMessages(estimate_pls(m$rawdata[sample.int(nrow(d),replace=TRUE),],m$measurement_model,m$smMatrix,inner_weights=m$inner_weights)); h<-unclass(seminr:::HTMT(b)); h[is.na(h)]<-0
 list(path=c(t(b$path_coef[cs,cs])), w=rowSums(b$outer_weights[m$mmVariables,]), l=rowSums(b$outer_loadings[m$mmVariables,]), h=c(t(h[cs,cs])), it=b$iterations)})
set.seed(124); idx<-sample.int(nrow(d),replace=TRUE)
jsonlite::write_json(list(constructs=cs,vars=m$mmVariables,items=it,modeB=modeB,P=P,data=as.matrix(d),idx=idx,boot=r),"golden.json",digits=NA,na="null",auto_unbox=TRUE)
