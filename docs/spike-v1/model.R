library(seminr)
mm_s <- constructs(
  composite("COMP", multi_items("comp_", 1:3)), composite("LIKE", multi_items("like_", 1:3)),
  composite("CUSA", single_item("cusa")), composite("CUSL", multi_items("cusl_", 1:3)))
sm_s <- relationships(paths(from=c("COMP","LIKE"), to=c("CUSA","CUSL")), paths(from="CUSA", to="CUSL"))
m_s <- estimate_pls(data=corp_rep_data, measurement_model=mm_s, structural_model=sm_s, missing=mean_replacement, missing_value="-99")
mm_e <- constructs(
  composite("QUAL", multi_items("qual_", 1:8), weights=mode_B), composite("PERF", multi_items("perf_", 1:5), weights=mode_B),
  composite("CSOR", multi_items("csor_", 1:5), weights=mode_B), composite("ATTR", multi_items("attr_", 1:3), weights=mode_B),
  composite("COMP", multi_items("comp_", 1:3)), composite("LIKE", multi_items("like_", 1:3)),
  composite("CUSA", single_item("cusa")), composite("CUSL", multi_items("cusl_", 1:3)))
sm_e <- relationships(paths(from=c("QUAL","PERF","CSOR","ATTR"), to=c("COMP","LIKE")), paths(from=c("COMP","LIKE"), to=c("CUSA","CUSL")), paths(from="CUSA", to="CUSL"))
m_e <- estimate_pls(data=corp_rep_data, measurement_model=mm_e, structural_model=sm_e, missing=mean_replacement, missing_value="-99")
