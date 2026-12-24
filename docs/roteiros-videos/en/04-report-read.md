# Video 4. Read the report

Author: Marllus Lustosa · Key in `videos.json`: `report` · Examples: Corporate reputation and mobile phone satisfaction (ECSI)

### Scene 1. First the ruler, then the measurement

> The report has many tables, but it follows a single logic: first the ruler, then the measurement.
>
> The ruler is the questionnaire. Do the satisfaction questions really measure satisfaction? Only after trusting the ruler does it make sense to ask whether satisfaction influences loyalty. If the ruler is bent, every measurement you take with it is bent too.
>
> Books call the first part the measurement model and the second part the structural model.

### Scene 2. The Summary and the signs

> The Summary is the dashboard of the car. It shows how many values were assessed and how many need attention. In this example, everything was met.
>
> There are three signs: met, attention and not met. Below each table is the criterion, with the page from the 2021 book by Hair and colleagues. When other authors use different limits, they appear separately, just for comparison.

### Scene 3. Outer loadings

> First table: outer loadings. What does it test? Whether each question moves together with the idea it should measure. It is a correlation: the closer to 1, the better.
>
> The limit is 0.708. Where does such an odd number come from? From a simple calculation: 0.708 squared is about 0.50. So, from that value up, half or more of the variation in the question comes from the construct. Below it, the question has more noise than signal.
>
> Here they all pass. The lowest is comp_2, with 0.798.
>
> Between 0.40 and 0.708, don't remove a question automatically: check whether removing it improves reliability or the AVE, and whether the question is essential to the concept. Below 0.40, remove it.

### Scene 4. Reliability

> Step on the scale three times in a row. If it reads 70, 70 and 71, it is reliable. If it reads 70, 55 and 92, it is not. Reliability is just that: do the questions of the same construct agree with each other?
>
> There are three measures. Cronbach's alpha is the most cautious one, and it treats all questions as equally good. Composite reliability, rho C, usually gives the highest value. Rho A generally falls between the two.
>
> The expected range is 0.70 to 0.95. For COMP we have 0.776, 0.832 and 0.865. All of them are met.
>
> Why is there an upper limit? Because above 0.95 the questions are almost copies. Asking "are you satisfied?" and "do you feel satisfied?" raises the alpha, but teaches you nothing new.

### Scene 5. AVE, convergent validity

> The last column is the AVE, average variance extracted. The name is scary, the idea is not: on average, how much of the answers comes from the construct, and not from noise?
>
> It is the average of the squared loadings. For COMP: 0.858, 0.798 and 0.818 squared, added up and divided by three, give 0.681. In other words, 68.1% of the variation in these questions comes from perceived competence. The minimum is 0.50.
>
> And why does CUSA say "not applicable"? Because it has only one question. There is nothing to compare it with.

### Scene 6. Discriminant validity and HTMT

> The next question is: are the constructs really different from each other? Suppose I tell you that I measure joy and happiness as two things. If the answers are practically the same, I have one thing with two names.
>
> The HTMT compares how similar questions from different constructs are with how similar questions from the same construct are. Near 1, the two constructs blur together.
>
> The limit is 0.85, or 0.90 when the concepts are naturally close, such as satisfaction and loyalty. Here the highest is 0.780, between competence and liking. Criterion met.
>
> The screen also shows Fornell-Larcker and cross-loadings, which you will find in older articles. What is recommended today is the HTMT.

### Scene 7. A report with problems

> So far it has been easy. But your study may look more like this one: another example, with 250 customers, also from mobile phones, and several red signs.
>
> Start with the loadings. CUSL2, one of the loyalty questions, has a loading of 0.202. Far below 0.40.
>
> Before removing it, find out why. The other two loyalty questions are about choosing the same provider again and recommending it. But CUSL2 asks how much the competitor would have to lower the price for the person to switch. It is a question about price, and hard to answer. It makes sense that it does not move with the others.

### Scene 8. Remove an indicator and compare

> I go to the model, click Loyalty and remove CUSL2. I calculate again.
>
> The alpha of loyalty went from 0.472, a fail, to 0.703. The AVE went from 0.517 to 0.766. And the R² hardly changed: from 0.457 to 0.454. The ruler got better and the conclusion held.
>
> In your article, say that you removed it, give the reason and show the loading the question had. Hiding this is bad practice.

### Scene 9. Not everything is fixed by removing

> Did that solve everything? No. The AVE of Image is 0.478, a little below 0.50. If I took out IMAG3, it would rise to 0.537. Sounds great. But the HTMT between image and quality, which was already high, would rise from 0.929 to 0.947. Better on one side, worse on the other.
>
> Expectation is worse: without its weakest question, the AVE passes, but the alpha only goes from 0.452 to 0.491 and still fails.
>
> And quality and satisfaction have an HTMT of 0.954: in this sample, people hardly tell one from the other. You don't solve that by deleting questions until the table turns green. It is a limitation of the questionnaire, and it has to be discussed in the text.
>
> Remove one question at a time, always with a theoretical reason, and know when to stop.

### Scene 10. Formative constructs need another test

> Everything we have seen applies to reflective constructs, the ones with symptoms. In formative ones, the ones with ingredients, it makes no sense to require the questions to agree. Flour and eggs don't have to be alike.
>
> Here there are three tests. First: does the sum of the ingredients represent the whole concept? Second: is any ingredient repeated? Third: does each ingredient contribute?

### Scene 11. First test: redundancy analysis

> For the first test, the questionnaire needs a general question, such as "overall, is the quality of this company high?". In this data set there is one, and it is called qual_global.
>
> I create a model with just QUAL, formative, pointing to that general question. The path came out as 0.805. The book asks for at least 0.708, the same reasoning as before: half of the variation in common. The eight ingredients represent quality as a whole well.
>
> Think about this before collecting data. If your questionnaire does not have the general question, this test cannot be done later.

### Scene 12. Second and third tests: VIF and weights

> The second test is the VIF, which looks for repetition. Imagine two witnesses who tell exactly the same story, word for word. You don't have two pieces of evidence, you have one. And you cannot tell how much each one is worth.
>
> Below 3, no problem. From 3 to 5, attention. From 5 up, critical. Among the ingredients of QUAL, the highest is 2.269. All good.
>
> The inner model table asks the same thing about the constructs. QUAL shows 3.487: it resembles the other antecedents. It deserves attention, but it does not stop the analysis.
>
> The third test is the weights. The weight of qual_6 is 0.398, the highest. That of qual_4 is practically zero. To know whether a weight differs from zero you need bootstrapping, in the next video.

### Scene 13. Now, the structural model

> With the ruler approved, I go back to the simple model and look at the hypotheses. In the path coefficients, the row is the origin and the column is the destination. Satisfaction is what pushes loyalty the most: 0.504.
>
> For the R², the book uses 0.25 as weak, 0.50 as moderate and 0.75 as substantial. Loyalty, with 0.562, is moderate. Satisfaction, with 0.295, is weak.
>
> But "weak" depends on the field. In human behavior, explaining 29.5% can be relevant. Compare it with studies similar to yours. And prefer the adjusted R² when comparing models with different numbers of arrows, because the ordinary R² never falls when you add one.

### Scene 14. f², the effect size

> The f² answers: if I took this piece out, how much would it be missed?
>
> With satisfaction in the model, the R² of loyalty is 0.562. Without it, it falls to 0.386. The difference, divided by what is still left to explain, gives about 0.40. That is a large effect.
>
> The cutoffs are 0.02 for small, 0.15 for medium and 0.35 for large. As for competence to loyalty, it is 0.000: take that arrow out, and nothing is lost.

### Scene 15. Indirect and total effects

> An effect can go direct or make a stopover. Competence hardly acts directly on loyalty: 0.009. But it increases satisfaction, and satisfaction increases loyalty. Multiplying the two legs, 0.162 times 0.504, we get 0.082. That is the indirect effect.
>
> Direct plus indirect gives the total effect: 0.091.
>
> If we looked only at the direct arrow, we would say that competence is useless. With the stopover, the story changes. Whether this is significant or not, bootstrapping will tell.

### Scene 16. Take it to your text

> Copy table takes the table to your text editor. At the end of the list, Excel and HTML export the whole report.

### Scene 17. Reading order

> To remember. Reflective: loadings, reliability, AVE and HTMT. Formative: redundancy, VIF and weights. Structural: inner VIF, paths, R² and f². In that order.
>
> We still need to know whether the numbers are solid, or just the luck of this sample. That is the subject of the next video: bootstrapping.
