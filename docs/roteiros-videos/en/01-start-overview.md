# Video 1. Overview of the tool

Author: Marllus Lustosa · Key in `videos.json`: `start` · Example: Corporate reputation, simple model

### Scene 1. The question the method answers

> Why does a customer stay loyal to a company? Because they find the company competent? Because they like it? Or because they are satisfied? And if it is a bit of everything, how much does each part weigh?
>
> Notice that none of these ideas can be measured with a ruler. There is no device that reads "liking equals seven". What you can do is ask. And this is where partial least squares structural equation modeling comes in: PLS-SEM.
>
> In this video you will see the tool from end to end, with a ready-made example. You don't need to know statistics, and you don't need to install anything.

### Scene 2. Construct and indicator

> This is the best-known example in the field: 344 mobile phone customers answering questions about their provider.
>
> Each ellipse is a construct: an idea you cannot measure directly. LIKE is how much the person likes the company. COMP is how competent they think the company is. CUSA is satisfaction, and CUSL is loyalty.
>
> Each rectangle is an indicator: one question from the survey. To measure how much people like the company, the researchers asked three things: whether they identify with this company more than with others, whether they would regret it if the company no longer existed, and whether they see it as a likeable company.
>
> Think of a fever. You cannot see the infection, but you can see the temperature, the body aches and the tiredness. The infection is the construct. The symptoms are the indicators.

### Scene 3. An arrow is a hypothesis

> Each arrow is one of the researcher's hypotheses. This one says: the more customers like the company, the more satisfied they are.
>
> The number on the arrow is the path coefficient. It usually lies between minus 1 and plus 1. Near zero, there is almost no effect. The further from zero, the stronger.
>
> From LIKE to CUSA the coefficient is 0.424. From COMP to CUSA it is 0.162. So, for satisfaction, liking the company weighs more than finding it competent.
>
> More precisely: when LIKE goes up by one standard deviation, satisfaction tends to go up by 0.424 standard deviations, holding COMP constant. A standard deviation is the typical distance between one person and the average. Using this unit lets you compare questions asked on different scales.

### Scene 4. R², how much the model explains

> Inside the ellipses that receive arrows you see the R². It tells you what share of the differences between people the model can explain.
>
> Some customers are very loyal, others hardly at all. The R² of loyalty is 0.562. That means 56.2% of those differences go along with what the model measures: competence, liking and satisfaction. The rest comes from things that are not here, such as price, coverage or habit.
>
> For satisfaction, the R² is 0.295, or 29.5%. That is not a flaw in the study. It is a sign that there is more behind satisfaction than these two ideas.

### Scene 5. The four steps in the footer

> The tool always follows four steps, and the footer shows which one you are in and what is left to do.
>
> Step 1, Data. This is your spreadsheet. Each row is a person and each column is a question. Here we have 344 rows and 41 columns. This is the screen where you find out that someone typed 55 where it should have been 5.

### Scene 6. Model and Calculate

> Step 2, Model. This is where you draw your theory. The numbers on the drawing update by themselves with every change.
>
> Step 3, Calculate. What does the program do at this point? It combines the questions of each construct into a single score for each person. It is an average in which some questions weigh more than others. Then it adjusts those weights, again and again, until they stop changing. In this example, 4 rounds were enough. These rounds are called iterations, and when the weights stop changing we say the algorithm has converged.
>
> With the scores ready, it calculates every arrow. That is the heart of the method.

### Scene 7. Interpret

> Step 4, Interpret. The report opens with a summary: what the model explains, and a list of checks. Here, every criterion was met.
>
> Each table tells you whether a number is met, needs attention or is not met. And below it is the criterion, with the book and the page, so you can cite it in your work. When there is something to do, a box also tells you what.

### Scene 8. What is missing: could this be chance?

> One important question is still open. These numbers came from these 344 customers. If I interviewed another 344, would I find something similar, or was this luck?
>
> The answer comes from bootstrapping, which has a video of its own. And there is also PLSpredict, which tests whether the model can predict people it has never seen. Both are in the Calculate menu.

### Scene 9. Your data stay with you

> An important point for anyone doing research: the data stay in your browser. The calculation happens on your computer, and your spreadsheet is not sent anywhere.
>
> For that same reason, to take your work to another computer you need to export the project. There is a video about that.
>
> So, where do you start? If you want to learn by drawing, click Tutorial: it follows every click with you. If you already have your spreadsheet, click Use my data. And if you are coming from SmartPLS, the Help menu shows where each command lives.

### Scene 10. Summary

> To remember: an ellipse is an idea, a rectangle is a question, an arrow is a hypothesis, and the R² tells you how much the model explains. Data, model, calculate, interpret. In the next video, we take the first step: importing and checking the data.
