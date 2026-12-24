# Video 5. Run bootstrapping

Author: Marllus Lustosa · Key in `videos.json`: `bootstrap` · Example: Corporate reputation, simple and extended models

### Scene 1. The problem: what if it were another sample?

> We found that competence increases satisfaction, with 0.162. But that came from 344 customers. If I had interviewed another 344, would I get 0.162 again? Probably not. Maybe 0.10. Maybe 0.22. Could it be zero?
>
> That is the question behind bootstrapping: is the result solid, or could it be an accident of who happened to be in the sample?
>
> Ideally, you would repeat the study thousands of times. Nobody has the money for that. Bootstrapping is a clever way to imitate that repetition using only the data you already have.

### Scene 2. The idea, with little balls

> Imagine that each customer is a little ball in this bag. I draw one, write it down and put it back. I draw another, write it down and put it back. I keep going until I have as many notes as there are balls.
>
> Because I put them back, some come out two or three times, and others never come out. The result is a sample that resembles the original, but is not the same. It is a subsample.
>
> In our case: 344 draws among 344 customers. With this new list, the tool recalculates the whole model and stores the result. And it repeats this 10 thousand times.
>
> In the end, instead of one number for each arrow, I have 10 thousand. And I can see how much they wobble.

### Scene 3. Why it works

> If the sample represents the population well, drawing from inside it imitates what would happen if you drew new people.
>
> If the 10 thousand results all stay far from zero, the effect is solid. If they spread out on both sides of zero, sometimes positive, sometimes negative, I cannot even state the direction.
>
> And why not use a classical test? Because traditional tests assume that the data follow the normal curve, and PLS-SEM does not require that. Neither does bootstrapping: it looks at the data themselves.
>
> But be careful: it does not work miracles. If you only interviewed your friends, bootstrapping will repeat your friends 10 thousand times. It measures the uncertainty of the draw; it does not fix a bad sample.

### Scene 4. Settings

> Next to Calculate, I choose Bootstrapping. There are four options.
>
> Subsamples: how many times to repeat. Use one thousand to try things out and 10 thousand for the final result, as the book recommends.
>
> Test type. Two-tailed asks: is the effect different from zero, up or down? One-tailed asks about one side only, and requires that you stated the direction before seeing the data. When in doubt, two-tailed.
>
> Significance level: the risk you accept of announcing an effect that does not exist. The usual value is 5%.
>
> Random seed: the number that starts the draw. With the same seed, anyone can repeat your result exactly. Write it in your article.

### Scene 5. Run

> The tool estimates the time on your computer. Larger models or simpler machines take longer. Keep this tab open and, if you like, go on using the tool. I click Start.
>
> Done: 10 thousand models calculated.

### Scene 6. Read the table, column by column

> Let's read just the first row, from competence to satisfaction.
>
> Original sample, 0.162: the number we already knew. Sample mean, 0.165: the average of the 10 thousand repetitions. They are close, which is a good sign.
>
> Standard deviation, 0.065: how much the result wobbles from one repetition to another. It is the typical margin of uncertainty.
>
> The t statistic, 2.50: the effect divided by the wobble, 0.162 by 0.065. Read it like this: the effect is two and a half times larger than its uncertainty. In a two-tailed test at 5%, it has to exceed 1.960.
>
> The p value, 0.013. If there were no effect at all, a result this far from zero would show up in about 1.3% of samples. That is rare, so we doubt the idea that there is no effect. Below 0.05, we call it significant.

### Scene 7. What the p value is not

> Two very common mistakes. First: a p of 0.013 does not mean there is a 98.7% chance that the hypothesis is true. It starts from the assumption that there is no effect, and measures how well the data fit with that.
>
> Second: significant does not mean important. With a huge sample, a tiny effect becomes significant. For size, look at the coefficient and the f².

### Scene 8. The confidence interval

> If I could take only one thing from this table, it would be the confidence interval. Line up the 10 thousand results, cut off the lowest 2.5% and the highest 2.5%. What is left is the 95% interval: from 0.037 to 0.291.
>
> Zero is outside, so the effect is significant. And the interval shows something the p hides: the effect may be quite small, near 0.04, or reasonable, near 0.29. We know it exists, but not very precisely.

### Scene 9. The hypothesis that did not pass

> Now the opposite: competence to loyalty. A coefficient of 0.009, a p of 0.867, an interval from minus 0.096 to plus 0.120. Zero is right in the middle.
>
> What do I write? "We found no support for this hypothesis." Don't write "it was proven that there is no effect". Absence of evidence is not evidence of absence.
>
> And don't delete the arrow. A hypothesis without support is also a result, and it should appear in the article.

### Scene 10. The hypotheses on the drawing

> On the drawing, the stars sum it all up. One star is p below 0.05. Two, below 0.01. Three, below 0.001. "ns" is not significant. And the Hypotheses tab says which ones were supported.

### Scene 11. Mediation

> Bootstrapping also settles a classic question: is satisfaction the route by which competence reaches loyalty? That is called mediation.
>
> First look at the indirect effect. From competence, through satisfaction, to loyalty: 0.082, with a p of 0.016. It exists. Then look at the direct one: 0.009, not significant. So only the indirect route holds. This is called full mediation: here, being competent is linked to loyalty only when it leaves the customer satisfied.
>
> For liking it is different. The indirect effect is 0.214 and the direct one is 0.342, both significant and in the same direction. That is partial mediation, of the complementary type.
>
> If you open the table of total effects, you will see that the total effect of competence on loyalty, 0.091, is not significant: a p of 0.169, with an interval from minus 0.036 to plus 0.224. It looks like a contradiction, but it is not. The total adds the solid leg to the direct one, which is almost zero and very uncertain, and that uncertainty contaminates the sum. The classification we use looks at the indirect and the direct effects, and does not require the total to be significant. In your article, report all three.
>
> In older texts you may see the Sobel test. The book recommends not using it: bootstrapping the indirect effect does that job.

### Scene 12. The same seed, the same answer

> Why so many repetitions? Watch what happens with only one hundred. With seed 123, the p of the first hypothesis is 0.013. With seed 456, it is 0.025. Almost double, just because of the draw.
>
> With one thousand, the values are 0.018 and 0.016: they are getting closer. With 10 thousand, they are 0.013 and 0.012, with the same confidence interval: from 0.037 to 0.291. The draw has almost stopped making a difference. That is why the final number calls for 10 thousand.
>
> And never change the seed until the p looks nice. Choose one beforehand, and stick with it.

### Scene 13. The HTMT, now with an interval

> Remember the HTMT between competence and liking, 0.780? It has uncertainty too. In the 95% interval, the upper bound is 0.858, slightly above 0.85, and that is why the screen asks for attention.
>
> But here the question has only one side: we want to know whether the HTMT is below the limit. So the book uses a one-tailed test at 5%, which corresponds to the 90% interval. Run that way, the upper bound is 0.847. Criterion met.
>
> This is not a trick. It is using the test that fits the question. Just don't make the switch afterwards, to rescue a path hypothesis.

### Scene 14. The weights of formative constructs

> The previous video left a question open about formative constructs: does each ingredient contribute? Now we can answer.
>
> The weight of qual_6 is 0.398 and it is significant. That of qual_4 is practically zero, with a p of 0.933. Should I remove it? Not yet. In a formative construct, taking out an ingredient changes the concept. The rule is to look at the loading as well: here it is 0.664, above 0.50. That shows the indicator is relevant on its own; it just adds no information beyond the others. The recommendation is to keep it, and the screen already says so.

### Scene 15. When the result sits on the fence

> And a hard case. The indirect effect of performance on satisfaction has a p of 0.061, which narrowly fails. But the interval goes from 0.004 to 0.093 and does not include zero, so it narrowly passes.
>
> The two disagree because they do different calculations. The p assumes that the repetitions form a symmetric curve; the interval just lines them up. Products of two coefficients are often asymmetric, and that is why the book prefers the interval.
>
> Be honest: report both and call it borderline. The world does not turn upside down between 0.049 and 0.051.

### Scene 16. If you change something later

> Did you change the model or the data? The old result disappears, because it no longer holds, and the tool asks you to recalculate. If you undo the change, it comes back.

### Scene 17. Summary

> To remember. Bootstrapping is redoing the analysis thousands of times, drawing from your own data with replacement. The standard deviation shows how much the result wobbles. An interval that does not include zero indicates a significant effect. And significant is not the same as important.
>
> In the next video, a different question: can the model predict people it has never seen?
