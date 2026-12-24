# Video 2. Import and check the data

Author: Marllus Lustosa · Key in `videos.json`: `data` · Example: Corporate reputation, as a CSV file

### Scene 1. Why check before calculating

> The calculation will never complain about bad data. If you hand it an absurd number, it gives you back a result with three decimal places that looks perfectly right. The one who has to be suspicious is you.
>
> Today I will show you how to import your spreadsheet. Then I will ruin the data on purpose, twice, so you can see how much damage it does.

### Scene 2. What the spreadsheet should look like

> The rule is simple: one row per person, one column per question, and the name of the question in the first row.
>
> Short names with the same beginning work best. Here, comp_1, comp_2 and comp_3 measure the same idea. The tool uses that beginning to build the constructs by itself.
>
> Keep one column for each question, with no columns of averages mixed in and no total rows at the end. You can use CSV, TXT, TSV and XLSX files. If yours is in the old XLS format or in SPSS format, save it as CSV or XLSX first.

### Scene 3. Import

> I click Use my data and choose the file. Before importing, the tool shows what it understood: 344 cases, 41 columns, all numeric, separated by semicolons.
>
> Read that line carefully. If you interviewed 344 people and you see 345 cases, there is one row too many. If a rating question shows up as text, someone typed a word where a number should be.

### Scene 4. The missing value code

> Now, this field. Many people leave questions blank. Some survey programs mark the blank with an impossible number, such as minus 99. It is a convention: minus 99 means "no answer".
>
> The tool recognized the minus 99 and suggested treating it as missing. I confirm and import. There are 11 missing answers, 0.1% of the total. That is very little.
>
> And what happens to them? By default, the tool replaces each missing answer with the mean of that question. The book by Hair and colleagues accepts this when less than 5% of the answers to a question are missing. Above that, the column is highlighted here.

### Scene 5. First damage: forgetting to declare −99

> I will open the example that already has the model drawn. Keep these numbers in mind: the R² of satisfaction is 0.295, and that of loyalty, 0.562.
>
> Now I will delete the code minus 99, as if I had forgotten about it. The tool now believes that 11 answers really are minus 99, on a scale that goes from 1 to 7.
>
> Look at the model. The R² of satisfaction dropped from 0.295 to 0.015. The path from LIKE to satisfaction, which was 0.424, became minus 0.047: even the sign changed. And the loading of cusl_1, which tells whether this question moves together with loyalty, went from 0.833 to minus 0.002.
>
> That is 11 cells out of more than 14 thousand. They destroyed the conclusion of the study, and no error message appeared.

### Scene 6. How the statistics give the problem away

> How would you notice this on your own? With the table of statistics. Always start with two columns: minimum and maximum. If the scale goes from 1 to 7, nothing can be below 1 or above 7. Here the minimum is minus 99. There, we found it.
>
> The standard deviation is shouting too: 9.812 on a scale from 1 to 7 is impossible. It measures how far answers usually fall from the mean.
>
> I put the minus 99 back in the field, and everything returns: a mean of 5.129, a standard deviation of 1.515.

### Scene 7. The other columns of the table

> Quickly, the rest of the table. Valid is how many people answered. The mean you already know. The median is the answer of the person right in the middle of the line, when we sort everyone from lowest to highest.
>
> Skewness shows whether the answers pile up on one side. For example, when almost everyone marks 6 or 7. Excess kurtosis shows whether there are very extreme answers, or very concentrated ones. Values beyond plus 2 or minus 2 are highlighted.
>
> PLS-SEM does not require the data to follow the normal curve, so a highlight here does not stop the analysis. It asks you to look at the column and report it.

### Scene 8. Second damage: a typing error

> Second test. In the Cases tab I see the whole spreadsheet and can correct values. I will do the opposite: the first customer answered 4 in comp_1, and I will type 55, like someone who bumped the keyboard.
>
> The little orange bar marks that this value was changed. If I hover over it, it shows the imported value.
>
> In the model, a single wrong number, from a single person, made the loading of comp_1 fall from 0.858 to 0.511, and the effect of competence on satisfaction fall from 0.162 to 0.073: less than half.

### Scene 9. Undo, and correct for real

> Control Z, and everything is back to normal. The original file on your computer is never changed.
>
> A word on method: only correct a value when you have a way of knowing the right one, for example, by looking at the paper questionnaire. If you don't, clear the cell. Empty counts as missing. Changing a value because it "spoils the result" is not correction, it is manipulation.

### Scene 10. Mean, or leave the person out?

> What if I don't want to replace missing answers with the mean? The alternative is to leave the whole person out. In Algorithm options I can change that.
>
> In this model, 336 of the 344 customers remain, and the R² of satisfaction goes from 0.295 to 0.296. Practically nothing changed, because very few answers were missing.
>
> When the choice does not change the conclusion, great, say so in your text. When it does, the problem is not the option: there are too many missing answers. I will leave it at the default.

### Scene 11. Replace the file without losing the drawing

> Did more questionnaires arrive? Use Replace data. The drawing stays, and the tool recalculates with the new file. The columns need to have the same names. If one that the model uses is missing, you are warned.

### Scene 12. Checklist

> Before leaving this screen, five questions. One: is the number of cases what I expected? Two: are the columns numeric? Three: were the missing value codes declared? Four: do minimum and maximum respect the scale? Five: does any column have more than 5% missing?
>
> Five good answers, and you can draw the model. That is the next video.
