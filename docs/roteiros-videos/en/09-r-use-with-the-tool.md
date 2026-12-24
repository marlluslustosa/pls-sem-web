# Video 9. Use R together with the tool

Author: Marllus Lustosa · Key in `videos.json`: `r` · Example: Corporate reputation, simple model

### Scene 1. Is R required?

> Do I need to know R to use this tool? No. Everything we have seen so far works without it.
>
> So why does this menu exist? R is a free language, widely used in statistics. And seminr is an R package for PLS-SEM, used in the book by Hair and colleagues that we follow here.
>
> It is good for three things: making your analysis repeatable, checking the numbers with a second program, and going beyond what the screen offers.

### Scene 2. View the code

> In View R code, the tool translates your drawing into code. Don't be scared, you can read it like a recipe.
>
> First: load the package and open the data file. Second, the measurement model: COMP is made up of comp_1, comp_2 and comp_3, in mode A, which is reflective. Third, the structural model: from COMP to CUSA and CUSL, from LIKE to CUSA and CUSL, from CUSA to CUSL. Those are our five arrows, in writing.
>
> Finally, calculate and show the summary.

### Scene 3. What this code is for

> Attach this code to your article. Anyone with R gets the same numbers, even if this tool ceases to exist. For that, the data file must be in the same folder as the code.
>
> The code includes bootstrapping, with the number of subsamples and the seed you used on screen. If you have not run it yet, it comes with 10 thousand.
>
> With the same seed, the confidence intervals also come out the same. Only the p value may differ a little: seminr shows the p value by proportion, which the tool gives in a separate table, just below the main one.

### Scene 4. Check against seminr

> Why believe the numbers in this tool? Don't believe them: check. In Check against seminr, the same model is calculated again in R, by another program, written by other people. And everything is compared: coefficients, loadings, weights, R², reliability, HTMT, VIF.
>
> They all match. The largest differences come after the tenth decimal place. That is just computer rounding.
>
> If a reviewer asks whether the program is reliable, this table is the answer for your own model.

### Scene 5. The console

> The R console runs R inside the browser, with nothing to install. The first time, it downloads about 25 megabytes.
>
> Two objects are already there. "mydata" is your spreadsheet, and "model" is your drawing, already calculated. I run this line, which asks for the paths, and the familiar numbers appear: 0.162, 0.009, 0.424.

### Scene 6. Create a model in R and bring it to the canvas

> You can also go the other way: create it in R and bring it to the drawing. This code builds the model without satisfaction: only competence and liking pointing to loyalty.
>
> The result: 0.092 for competence, 0.558 for liking and an R² of 0.386. Remember the video about the report, where the R² of loyalty fell from 0.562 to 0.386 without satisfaction? This is that calculation.
>
> I click Bring to the canvas, and the model becomes a drawing.

### Scene 7. Careful with missing values

> A word of caution: I used "mydata", and not "corp_rep_data", which is the same data set inside seminr. In it, missing answers are marked as minus 99, and if you don't say so, they enter the calculation. The R² plunges from 0.386 to 0.017.
>
> It is the same mistake as in video 2, now in R. The "mydata" object already comes with missing answers taken care of.

### Scene 8. Use the R on your computer

> If you already have R installed, you can connect the tool to it. On Windows, download the file and double-click it. Windows may show a blue warning, because the file came from the internet. Click More info, and then Run anyway.
>
> On Mac, on Linux or in RStudio, copy the line shown here, paste it into the R console and press Enter. The tool opens in a new tab, already connected to R.
>
> The first time, it installs what is missing, and that may take a few minutes. Only this computer has access. And to take your project to that new tab, export the whole project and import it there.

### Scene 9. When it is worth it

> Which engine should you use day to day? The browser's fast core, which is the default. It gives the same numbers and usually finishes sooner.
>
> Use local R when you want to run your own code with other packages and with files from your computer. For that very reason, only run code there that you trust.

### Scene 10. End of the series

> We have reached the end. You imported and checked data, drew a theory, tested the ruler, measured the effects, checked whether they are solid and whether the model predicts, dealt with an "it depends", recorded every step and checked everything with a second program.
>
> Now it is your data's turn. If you get stuck on any screen, press F1: the help for that screen opens right away. Good luck with your research!
