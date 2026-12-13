# World Tycoon

A property trading game for 2 to 6 players, with real cities and countries. Play it pass-and-play on one phone. Any seat can be played by the phone.

## Board

The board has 40 spaces. Each of the 8 colour groups is a country.

- **Countries.** Players pick 8 countries on the setup screen, or use the default set or a random set.
- **Ranking.** The game sorts the 8 countries by GDP, GDP per person or population. The lowest-ranked country gets the cheapest squares and the highest gets the dearest. The cheapest and the dearest countries have 2 cities each. The others have 3.
- **Cities.** Inside a country, the biggest or best-known city gets the dearest square.
- **Prices.** Prices and rents belong to the square, not to the country. So every board plays the same, whichever countries are picked.
- **Airports.** Each side of the board has 1 airport. It is the main airport of the dearer of that side's two countries.
- **Other spaces:**

| Space | What it does |
|---|---|
| Passport Control | Collect $200M each time you pass it. |
| Quarantine | Jail. To leave, roll a double, pay $50M or use a diplomatic pass. After 3 failed rolls you must pay. |
| Transit Lounge | A free rest stop. With the pot rule on, you win the pot here. |
| Detained at Customs | Go to quarantine. |
| Telecoms, Shipping Port | Rent is 4 times the dice roll if one is owned, or 10 times if both are owned. |
| Departures, Postcards | Card decks with travel-themed text. |
| Airport Tax, Duty Free | Pay $200M or $100M. |

## Rules

- Roll two dice. A double gives another roll. Three doubles in a row sends you to quarantine.
- Land on an unowned city to buy it. If you don't buy it and auctions are on, every player bids for it, starting with the player who landed on it.
- Owning a whole country doubles the bare rent. You can then build up to 4 apartments and then a tower on each city. You must build and sell evenly across the country.
- You can mortgage a city for half its price. Paying it off costs that amount plus 10%. A country must have no buildings before you can mortgage any of its cities.
- If you can't pay, you must raise the money first, by mortgaging, selling buildings or trading. If you still can't pay, you go bankrupt. Everything you own goes to the player you owe. If you owe the bank, your cities go back on sale.
- The game ends when one player is left. The Finish button ends it early: the player with the highest worth wins. Worth is cash, plus cities at their price (half price if mortgaged), plus buildings at cost.

## Options

- **Auctions.** On by default.
- **Airport bonus.** Off by default. If it is on, an airport's rent doubles when its owner also has every city in the airport's country.
- **Transit Lounge pot.** Off by default. If it is on, taxes and fees go into a pot, and landing on the Transit Lounge wins it.

## Trades in pass-and-play

The player whose move it is taps Trade, picks a partner, and chooses cities, cash and diplomatic passes on both sides. The game then says "Pass the phone to …". The other player can accept, say no or make a counter-offer. A counter-offer passes the phone back.

A city can't be traded if its country has any buildings. A player who gets a mortgaged city pays the bank 10% of the mortgage.

## Phone players

- **Buying.** Buys a city if the purchase leaves a cash reserve, or if the city completes a country.
- **Auctions.** Bids up to a value that rises if the city completes or blocks a country.
- **Building.** Builds while it keeps at least $150M.
- **Raising money.** Mortgages spare cities first, then sells buildings.
- **Trading.** At the end of its turn, it may offer a swap or cash for the one city it needs to complete a country. It makes at most 3 offers for each city. A person gets this offer on a "Pass the phone to …" screen.
- **Trades it is offered.** It accepts if the deal is worth at least 10% more to it than what it gives up.

## Data

Country figures are IMF estimates for 2026, taken from Wikipedia's lists of countries by nominal GDP and by nominal GDP per person, in November 2026. Population is GDP divided by GDP per person. The country table is `COUNTRIES` near the top of `index.html`. The figures only set the order of the countries, so small errors don't matter.

## Saving

Settings are saved under `tycoon-settings` and a game in progress under `tycoon-game`.
