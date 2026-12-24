# Video 6. Assess prediction with PLSpredict

Author: Marllus Lustosa · Key in `videos.json`: `predict` · Examples: Corporate reputation and Social media influencers

### Scene 1. Explaining is not predicting

> A student gets a list of exercises with the answer key and gets almost everything right. Did they learn the subject, or memorize the answers? There is only one way to know: give them an exam with new questions.
>
> The R² is the grade on the list with the answer key. The model saw these 344 customers, adjusted itself to them, and was then assessed on the very same people. The R² of 0.562 says how well it explains those it already knows.
>
> PLSpredict is the exam with new questions. It asks: if a customer arrives that the model has never seen, is the guess any good?
>
> This matters a lot when research is meant to guide decisions: which customer will leave, which student will drop out.

### Scene 2. How it does that without new data

> But I don't have new customers. The way out is to hide some of mine.
>
> The tool splits the 344 into ten groups, of about 34 people each. It hides the first group. It estimates the model with only the other nine. Then it tries to guess the answers of the hidden group, and compares them with what those people actually answered.
>
> Next it puts the group back, hides the second one, and so on. In the end, everyone was predicted once by a model that did not know them.
>
> Since the split is random, it repeats everything ten times, with different splits. That way the result does not depend on a single draw.

### Scene 3. How it differs from bootstrapping

> Don't confuse this with bootstrapping. There, we draw with replacement to find out whether each arrow is solid. Here, we set people aside to find out whether the guess works. They are different questions, and one does not replace the other.

### Scene 4. Settings and run

> In Calculate, PLSpredict. Ten folds, ten repetitions, seed 123. These are the recommended values, and I leave them as they are.
>
> Predict from: direct antecedents means that loyalty is predicted using everything that points to it, including satisfaction. The other option uses only the beginning of the model. I will come back to that. Start.

### Scene 5. Q²predict: does it beat the laziest guess?

> The first column is Q²predict. Think of the laziest guess in the world: answering the average for everyone. "What will this customer mark? The average. And that other one? The average."
>
> Q²predict compares your model with that guess. Above zero, the model makes smaller errors. Zero or negative, you would be better off guessing the average, and the analysis stops here.
>
> Here they are all positive: 0.377, 0.492 and 0.369 for loyalty, and 0.282 for satisfaction. It cleared the first hurdle.

### Scene 6. RMSE: how big the error is

> RMSE is the typical size of the error, on the same scale as the question. For cusl_1, 1.193. On a scale from 1 to 7, the model is usually off by about one point.
>
> RMSE punishes large errors more. The table also shows the MAE, which treats all errors alike. Prefer the MAE when a few errors are much larger than the others, on one side only.

### Scene 7. The real rival: the linear model

> Is an error of 1.193 good or bad? It depends on who I compare it with. Beating the lazy guess is the bare minimum. The serious rival is the LM, a linear regression that uses the loose questions, without constructs and without your theory.
>
> If your theory helps, PLS should make smaller errors than the regression. For cusl_1, PLS is off by 1.193 and the LM by 1.205. The difference is negative: PLS errs less. The same happens for cusl_2 and cusl_3.

### Scene 8. The verdict

> Now we count. If PLS errs less on all the questions, predictive power is high. On most of them, or half, medium. On a minority, low. On none, there is no predictive power.
>
> Loyalty won three out of three: high power. It is the final construct of the model, the one we want to predict. That is where you should focus your reading.

### Scene 9. And satisfaction, with "none"?

> Satisfaction shows "none", in red. It is alarming, but look at the number. There is only one question, so it is all or nothing. And PLS lost by 0.005: 0.995 against 0.990. On a scale from 1 to 7, nobody would notice.
>
> The right reading: to predict satisfaction, the theory does not improve on what a simple regression already does. That does not invalidate the hypotheses or make the model useless. Report it, explain that it is a single item, and move on to the main construct.

### Scene 10. Direct or earliest antecedents

> Back to that option. If I want to predict someone's loyalty, will I have that person's satisfaction in hand? If I do, I use the direct antecedents. If I only know the beginning of the model, competence and liking, I use the earliest ones.
>
> Without satisfaction, the Q²predict of loyalty falls from 0.557 to 0.376. It makes sense: I took away the best clue. And loyalty still wins three out of three.

### Scene 11. A second example: influencers

> Another example, about social media influencers, with 222 people. Purchase intention, PI, wins four out of five: medium power. Perceived quality wins all of them: high.
>
> Now WTP is how much the person would pay for the product, in euros. The typical error is 16 euros, when the average people would pay is less than 19. The Q²predict is positive, 0.188, so it beats the average, but it is still far off. Predicting how much someone would pay is much harder than predicting whether they feel like buying.
>
> And notice: you cannot compare the error of 16 with the 1.2 of the other example. RMSE is on the scale of the question. One is in euros, the other in points.

### Scene 12. If the result is bad

> If the power came out low, check in this order: are there mistyped values? Are there questions with low loadings? Is an important antecedent missing? Is there a curved relationship that a straight line does not capture?
>
> And it may be just what it is: a model that is good at explaining and weak at predicting. If your goal is to test theory, that is a limitation to report, not a failure.

### Scene 13. Summary

> To remember. The R² is the grade with the answer key, PLSpredict is the new exam. First, Q²predict above zero. Then, compare the error with that of the linear model and count on how many questions PLS wins. And focus on the construct you want to predict.
>
> In the next video: when the answer is "it depends". We will talk about moderation.
