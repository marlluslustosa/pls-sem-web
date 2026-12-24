# Video 7. Add a moderation

Author: Marllus Lustosa · Key in `videos.json`: `moderation` · Examples: Corporate reputation and Social media influencers

### Scene 1. The answer "it depends"

> Is a satisfied customer a loyal customer? Usually, yes. But think of someone tied to a contract, with a heavy fine for leaving. That person stays with the company whether satisfied or not. For them, satisfaction makes less difference.
>
> So the answer is: it depends. It depends on how costly it is to switch. When the strength of a relationship depends on a third thing, we have a moderation. And that third thing is the moderator.

### Scene 2. Moderation is not mediation

> The names are similar, but the ideas are not. The mediator is a bridge: the effect passes through it. The moderator is a volume knob: it turns up or down an effect that already exists.
>
> That is why, on the drawing, the moderator's arrow does not point to an ellipse. It points to another arrow.

### Scene 3. The hypothesis and the data

> Our hypothesis: the higher the cost of switching providers, the weaker the effect of satisfaction on loyalty.
>
> The data already have four questions about this: whether switching takes a lot of time, whether it is expensive, whether it takes effort to get used to another company's rules, and whether it would be a hassle.

### Scene 4. Create the moderator

> I select the four and drag them onto the canvas, below the arrow I am interested in. The suggested name is SWITCH, and I change it to SC, for switching costs. That is what the book calls it. Reflective, because they are four signs of the same difficulty.
>
> The numbers vanished from the drawing. Don't worry: SC is still loose, and the tool only calculates when everything is connected.

### Scene 5. Connect the moderator to the arrow

> I press C, for connect, and drag from SC to the middle of the arrow between satisfaction and loyalty. I drop it on top of the line, not on the ellipse.
>
> Two things appeared. The dashed purple line is the moderation. And there is also a regular arrow, from SC straight to loyalty. The tool creates this arrow because the calculation needs it: without the effect of switching costs themselves, that effect would get mixed up with the moderation.
>
> If you prefer to type, the Hypotheses tab accepts: SC, asterisk, CUSA, arrow, CUSL.

### Scene 6. What the calculation does

> What happens inside? There are two stages. In the first, the tool calculates each person's score on each construct, as always. In the second, it multiplies the satisfaction score by the switching cost score. That product becomes a new column, the interaction term.
>
> Why multiply? Because the product is only high when both scores move away from the average on the same side. It captures exactly the "together" part, which neither one shows alone. If this column helps to explain loyalty, then the combination matters.

### Scene 7. The moderator's ruler counts too

> SC is a construct like the others, so the ruler comes first. Loadings above 0.708, an AVE of 0.705, a composite reliability of 0.905. Good.

### Scene 8. Test it

> Now the test. Bootstrapping with 10 thousand subsamples. I open the Moderation section.
>
> The interaction term is minus 0.071, with a p of 0.025. It is significant. The negative sign confirms the direction of the hypothesis: the higher the switching cost, the weaker the effect of satisfaction.
>
> The confidence interval goes from minus 0.136 to minus 0.012. Zero is outside, but only just. There is moderation, and it is modest.

### Scene 9. Translate it into people: the slopes

> Minus 0.071 does not say much to someone outside the field. The chart does. There are three lines, one for each type of customer. The steeper the line, the larger the effect of satisfaction.
>
> For those who find it easy to switch, one standard deviation below the average, the effect is 0.538. For those at the average, 0.466. For those who find it hard to switch, 0.395.
>
> The arithmetic is simple: 0.466, plus or minus 0.071. In every group, satisfaction matters. But it matters more for those who are free to leave.

### Scene 10. Is it large or small?

> The f² of the interaction is 0.014. By the usual cutoffs, it would be less than small. But interactions are naturally small, and they have cutoffs of their own: 0.005 small, 0.01 medium, 0.025 large. So ours is medium.

### Scene 11. The number 0.466 changed its meaning

> Here is a detail that trips up many people. Before, the arrow from satisfaction to loyalty was 0.504. Now it is 0.466. It is no longer the overall effect. It is the effect for someone with an average switching cost.
>
> So, to test the main effect, use the model without the moderation. And use the model with it to test the moderation.

### Scene 12. An honest caveat

> Not everything turned green. The HTMT between competence and switching cost is 0.850, right at the limit. In the 95% interval, which is the one on screen, the upper bound is 0.909. And in the 90% one, which we saw is better suited to the HTMT, the upper bound is 0.900, still above 0.85. In other words, in this sample, people do not separate the two ideas well.
>
> In an article, I would report this as a limitation and discuss the questions. Adding a construct means checking the ruler again, and sometimes a new problem shows up.

### Scene 13. When there is no moderation

> Now an opposite case. The hypothesis: product quality weighs more on purchase intention when the person finds the influencer competent.
>
> The interaction is 0.047, with a p of 0.292. The interval goes from minus 0.038 to plus 0.134 and includes zero. We found no support.
>
> And watch out for the trap: the slopes seem to grow, from 0.063 to 0.109 and 0.156. If I showed only the chart, it would look like a beautiful story. But the difference between the lines may be just chance. First the test, then the chart. Never the other way around.

### Scene 14. Summary

> To remember. Moderation means "it depends". Drag from the moderator to the arrow. What decides is the interaction term, in bootstrapping. And what explains is the chart with the three levels.
>
> In the next video: how to keep all this, take it to another computer, and hand in a document with every step you took.
