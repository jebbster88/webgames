# Five Dice

A dice game for 1 to 6 players, with the classic five-dice rules. Play it pass-and-play on one phone. Any seat can be played by the phone.

## Rules

- On your turn, roll up to 3 times. Between rolls, tap dice to keep them.
- Then pick one empty box on your scorecard: tap the box, then tap Score. If nothing fits, you must put 0 in a box.
- After 13 rounds, the highest total wins.

| Box | Scores |
|---|---|
| Ones to Sixes | The total of the dice showing that number |
| Bonus | 35 if Ones to Sixes add up to 63 or more |
| Three of a Kind, Four of a Kind | The total of all five dice, if at least 3 (or 4) are the same |
| Full House | 25 for three of one number and two of another |
| Small Straight | 30 for four numbers in a row |
| Large Straight | 40 for five numbers in a row |
| Five of a Kind | 50 for all five dice the same |
| Chance | The total of all five dice |

**Extra Five of a Kind.** If the Five of a Kind box is already filled, a new Five of a Kind must go in the matching box from Ones to Sixes. If that box is full, it can go in any other box in the bottom half, and it counts as a Full House or a straight. If the bottom half is full too, it must go in a box from Ones to Sixes. With the bonus option on, and 50 in the Five of a Kind box, it also scores 100 extra.

## Phone players

The phone works out the exact odds for every way to keep dice, looking ahead over both rerolls. It values each box by how much its score beats an average score for that box. It also aims for the 63 needed for the bonus.

In tests, phone players scored between about 200 and 300.

## Saving

Settings are saved under `fivedice-settings`, a game in progress under `fivedice-game`, and the best score by a person under `fivedice-best`.
