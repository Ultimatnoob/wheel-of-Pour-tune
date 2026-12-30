// Bartender's cards, curveballs and drink names: content plus pure lookups. Plain globals, no dependencies.

const DRINK_NAME_MAX = 30;

// Keys are "spirit|theme" in lower case (see cardKey / the aliases below).
const CARD_PAIRS = {
  'vodka|citrusy': {
    name: 'Lemon Drop',
    pour: '2 parts vodka, 1 part lemon juice, 1 part orange liqueur or simple syrup',
    method: 'Shake hard with ice, strain into a sugar-rimmed glass',
    showoff: 'A tiny pinch of salt makes the lemon louder',
  },
  'vodka|tropical': {
    name: 'Bay Breeze',
    pour: '2 parts vodka, 3 parts pineapple juice, 1 part cranberry juice',
    method: 'Build over ice, cranberry last',
    showoff: 'Shake the pineapple first: it foams up like egg white',
  },
  'vodka|dessert': {
    name: 'White Russian',
    pour: '2 parts vodka, 1 part coffee liqueur, 1 part cream',
    method: 'Stir the first two over ice, float the cream over the back of a spoon',
    showoff: 'Orange zest and a pinch of salt over the cream',
  },
  'vodka|cozy winter': {
    name: 'Apple Mule',
    pour: '2 parts vodka, 2 parts apple juice, 3 parts ginger beer, squeeze of lime',
    method: 'Build over ice, ginger beer last',
    showoff: 'Cinnamon-sugar rim and a fanned apple slice',
  },
  'rum|citrusy': {
    name: 'Daiquiri',
    pour: '2 parts white rum, 1 part lime juice, \u00be part simple syrup',
    method: 'Shake hard with ice, strain',
    showoff: 'Swap some lime for grapefruit and add a little maraschino liqueur, Hemingway style',
  },
  'rum|tropical': {
    name: 'Pi\u00f1a Colada',
    pour: '2 parts rum, 3 parts pineapple juice, 1\u00bd parts cream of coconut',
    method: 'Shake or blend with plenty of ice',
    showoff: 'Float dark rum on top and grate nutmeg over it',
  },
  'rum|dessert': {
    name: 'Rum Alexander',
    pour: '1\u00bd parts dark rum, 1 part cr\u00e8me de cacao, 1 part cream',
    method: 'Shake with ice, strain',
    showoff: 'Add a little cold espresso and grate chocolate on top',
  },
  'rum|cozy winter': {
    name: 'Stormy Ginger',
    pour: '2 parts dark rum, 4 parts ginger beer, \u00bd part lime juice',
    method: 'Ginger beer and lime over ice, float the rum',
    showoff: 'A few dashes of bitters or a touch of allspice liqueur',
  },
  'tequila|citrusy': {
    name: 'Margarita',
    pour: '2 parts tequila, 1 part lime juice, 1 part orange liqueur',
    method: 'Shake with ice, strain, half salt rim',
    showoff: 'Swap a quarter of the tequila for mezcal',
  },
  'tequila|tropical': {
    name: 'Pineapple Margarita',
    pour: '2 parts tequila, 2 parts pineapple juice, 1 part lime juice, \u00bd part simple syrup',
    method: 'Shake hard with ice, strain over fresh ice',
    showoff: 'Shake with one slice of jalape\u00f1o, chilli-salt rim',
  },
  'tequila|dessert': {
    name: 'Caf\u00e9 Reposado',
    pour: '2 parts tequila, 1 part coffee liqueur, 1 part cold strong coffee',
    method: 'Shake hard with ice until foamy, strain',
    showoff: 'Express orange peel over the foam and dust with cinnamon',
  },
  'tequila|cozy winter': {
    name: 'Orchard Margarita',
    pour: '2 parts tequila, 2 parts apple juice, 1 part lemon juice, \u00bd part honey or maple syrup',
    method: 'Shake with ice, strain over fresh ice',
    showoff: 'Cinnamon-salt rim, thin apple fan',
  },
  'whiskey|citrusy': {
    name: 'Whiskey Sour',
    pour: '2 parts whiskey, 1 part lemon juice, \u00be part simple syrup',
    method: 'Shake with ice, strain over fresh ice',
    showoff: 'Float a little red wine on top: that\u2019s a New York Sour',
  },
  'whiskey|tropical': {
    name: 'Pineapple Whiskey Sour',
    pour: '2 parts whiskey, 1\u00bd parts pineapple juice, \u00bd part lemon juice, \u00bd part simple syrup',
    method: 'Shake hard with ice, strain over fresh ice',
    showoff: 'Dot bitters on the foam and drag a toothpick through them',
  },
  'whiskey|dessert': {
    name: 'Revolver',
    pour: '2 parts bourbon, \u00bd part coffee liqueur, 2 dashes orange bitters or a strip of orange peel',
    method: 'Stir with ice, strain',
    showoff: 'Chill the glass first and express orange peel over the top',
  },
  'whiskey|cozy winter': {
    name: 'Maple Old Fashioned',
    pour: '2 parts whiskey, \u00bc part maple syrup, 2 dashes bitters',
    method: 'Stir over ice for 30 seconds',
    showoff: 'Split the whiskey with apple brandy',
  },
};

// Spirit starting points (used when the exact pair is not in CARD_PAIRS).
const SPIRIT_STARTS = {
  whiskey: CARD_PAIRS['whiskey|citrusy'],
  vodka: {
    name: 'Moscow Mule',
    pour: '2 parts vodka, 4 parts ginger beer, \u00bd part lime juice',
    method: 'Build over ice',
    showoff: '',
  },
  tequila: CARD_PAIRS['tequila|citrusy'],
  rum: CARD_PAIRS['rum|citrusy'],
  gin: {
    name: 'Tom Collins',
    pour: '2 parts gin, 1 part lemon juice, \u00be part simple syrup, soda to top',
    method: 'Shake all but the soda, pour over ice, top up',
    showoff: '',
  },
  brandy: {
    name: 'Sidecar',
    pour: '2 parts brandy, 1 part orange liqueur, \u00be part lemon juice',
    method: 'Shake with ice, strain',
    showoff: '',
  },
  amaro: {
    name: 'Amaro Spritz',
    pour: '2 parts amaro, 3 parts sparkling wine, 1 part soda',
    method: 'Build over ice in a big glass',
    showoff: '',
  },
  // Drink the Part characters: no citrus and at most three ingredients, so they fit every rule.
  'bond villain': {
    name: 'The Cold Stare',
    pour: '2\u00bd parts gin or vodka, \u00bd part dry vermouth',
    method: 'Stir over ice for 30 seconds, strain into a frozen glass',
    showoff: '',
  },
  'bitter ex': {
    name: 'I Object',
    pour: '1 part gin, 1 part Cynar or other bitter liqueur, 1 part sweet vermouth',
    method: 'Stir over ice, strain over fresh ice',
    showoff: '',
  },
  'old pirate': {
    name: 'Shore Leave',
    pour: '2 parts dark or spiced rum, 4 parts ginger beer',
    method: 'Build over ice, rum last so it floats',
    showoff: '',
  },
  'tired santa': {
    name: 'Milk and Cookies',
    pour: '2 parts dark rum or brandy, 1 part cream, \u00bd part maple syrup',
    method: 'Shake hard with ice, strain',
    showoff: '',
  },
  'pale ghost': {
    name: 'The Widow\u2019s Draught',
    pour: '2 parts gin, 1 part elderflower liqueur or cordial, 1 part cream',
    method: 'Shake hard with ice, strain into a chilled glass',
    showoff: '',
  },
  'disco diva': {
    name: 'Glitterball',
    pour: '2 parts vodka, 1 part peach schnapps, 3 parts cranberry juice',
    method: 'Build over plenty of ice',
    showoff: '',
  },
};

const GENERIC_START = {
  name: 'The Golden Ratio',
  pour: '2 parts anything strong, 1 part something sour, 1 part something sweet',
  method: 'Shake with ice, taste, adjust, strain',
  showoff: '',
};

// Theme steers: easy = a sentence appended to the method, showoff = the show-off move.
const THEME_STEERS = {
  citrusy: { easy: 'Fresh juice beats bottled.', showoff: 'Use two citruses and express the peel over the top' },
  tropical: { easy: 'Add pineapple or coconut and lots of ice.', showoff: 'Shake pineapple hard for a natural foam' },
  dessert: { easy: 'Add coffee, chocolate or cream, and go easy on the citrus.', showoff: 'A pinch of salt makes chocolate and coffee taste richer' },
  'cozy winter': { easy: 'Add cinnamon, apple or ginger.', showoff: 'Warm the spices in the syrup first' },
  tiki: { easy: 'Two juices, one spice, crushed ice.', showoff: 'Falernum or orgeat, and a mint sprig slapped awake' },
  brunch: { easy: 'Top it with bubbles or cold coffee.', showoff: 'Savoury rim, fresh juice, tall glass' },
  holiday: { easy: 'Cranberry, cream or baking spice all work.', showoff: 'Grate fresh nutmeg at the table' },
  sour: { easy: 'Keep it to spirit, citrus and sugar.', showoff: 'Dry shake first (no ice) with a spoon of chickpea water for foam' },
  'spirit-forward': { easy: 'Skip the juice. Stir, don\u2019t shake.', showoff: 'Swap the juice for vermouth and stir a full 30 seconds' },
  'low-abv': { easy: 'Flip the ratio: 1 part strong to 4 parts mixer.', showoff: 'Build it on vermouth, sherry or amaro instead of a spirit' },
  'color challenge': { easy: 'Pick one colour and commit: drink, garnish and glass.', showoff: 'Layer it: pour the heaviest liquid first, the rest over a spoon' },
  highball: { easy: 'Tall glass, lots of ice, and top it with something fizzy.', showoff: 'Chill the glass and the mixer, then pour the bubbles slowly down the side' },
  'herb garden': { easy: 'Add mint, basil, rosemary or cucumber, and press the herbs gently.', showoff: 'Slap the herb sprig between your palms before it goes in as garnish' },
  'three max': { easy: 'Stick to three ingredients; the garnish is free.', showoff: 'Spend the free garnish on something that adds flavour as well as looks' },
  savoury: { easy: 'Add a pinch of salt, a herb, a splash of brine or a little spice.', showoff: 'Rim the glass with salt and cracked pepper' },
  'no citrus': { easy: 'Get your sharpness from vinegar, a shrub or tart juice like cranberry.', showoff: 'Make a quick shrub with berries, sugar and a splash of vinegar' },
  'one colour': { easy: 'Pick one bold colour and match the drink and garnish to it.', showoff: 'Serve it in matching glassware so the whole thing reads as one block of colour' },
  'story garnish': { easy: 'Choose a garnish that says something about your character.', showoff: 'Build a tiny scene on the rim and narrate it as you serve' },
  bubbles: { easy: 'Top it with soda, tonic or something sparkling, and pour gently.', showoff: 'Add the bubbles at the table so the judges hear the fizz' },
  'big aroma': { easy: 'Put something fragrant on top: fresh herbs or warm spice.', showoff: 'Toast a cinnamon stick or rosemary sprig just before you serve' },
  'zero proof': { easy: 'Swap every alcoholic part for strong cold tea, juice or an alcohol-free spirit.', showoff: 'Brew the tea extra strong or smoky to give the drink some bite' },
};

const GENERIC_STEER = {
  easy: 'Taste it before you serve it: too sharp, add sweet; too sweet, add sour.',
  showoff: 'Chill the glass and express citrus peel over the top',
};

// Spirit-forward overrides every spirit: sour starting points would contradict the theme.
const SPIRIT_FORWARD_START = {
  name: 'Old Fashioned',
  pour: '2 parts of your spirit, \u00bc part simple syrup, 2 dashes bitters',
  method: 'Stir over ice for 30 seconds',
};

// Zero proof overrides every start too: all of them contain alcohol.
const ZERO_PROOF_START = {
  name: 'The Sober Truth',
  pour: '3 parts strong cold tea, 1 part fruit juice, \u00bd part honey or syrup',
  method: 'Shake with ice, strain',
};

const SPIRIT_ALIASES = {
  agave: 'tequila',
  sugarcane: 'rum',
  'brandy/cognac': 'brandy',
  cognac: 'brandy',
  whisky: 'whiskey',
  'wild card': '',
};
const THEME_ALIASES = {
  'low abv': 'low-abv',
  'spirit forward': 'spirit-forward',
  'colour challenge': 'color challenge',
  winter: 'cozy winter',
};

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

// Pure: list text without a trailing parenthetical, lower case, e.g. "Agave (tequila or mezcal)" -> "agave".
function cardKey(text) {
  return String(text == null ? '' : text).replace(/\s*\([^)]*\)?\s*$/, '').trim().toLowerCase();
}

function sentence(text) {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

// Pure: the card for this heat's spirit and theme text. Always returns four non-empty strings.
function bartenderCard(spiritText, themeText) {
  let s = cardKey(spiritText);
  let t = cardKey(themeText);
  if (hasOwn(SPIRIT_ALIASES, s)) s = SPIRIT_ALIASES[s];
  if (hasOwn(THEME_ALIASES, t)) t = THEME_ALIASES[t];
  const steer = hasOwn(THEME_STEERS, t) ? THEME_STEERS[t] : GENERIC_STEER;
  if (t === 'spirit-forward') {
    return { name: SPIRIT_FORWARD_START.name, pour: SPIRIT_FORWARD_START.pour, method: SPIRIT_FORWARD_START.method, showoff: steer.showoff };
  }
  if (t === 'zero proof') {
    return { name: ZERO_PROOF_START.name, pour: ZERO_PROOF_START.pour, method: `${sentence(ZERO_PROOF_START.method)} ${steer.easy}`, showoff: steer.showoff };
  }
  const pair = hasOwn(CARD_PAIRS, `${s}|${t}`) ? CARD_PAIRS[`${s}|${t}`] : null;
  if (pair) return { name: pair.name, pour: pair.pour, method: pair.method, showoff: pair.showoff };
  const start = s && hasOwn(SPIRIT_STARTS, s) ? SPIRIT_STARTS[s] : GENERIC_START;
  return { name: start.name, pour: start.pour, method: `${sentence(start.method)} ${steer.easy}`, showoff: steer.showoff };
}

// Curveballs: index into this array travels in the timer message.
const CURVEBALLS = [
  'The garnish must be taller than the glass.',
  'Trade one ingredient with your rival.',
  'Serve it in something that isn\u2019t a cocktail glass.',
  'Rim the glass. With what? Your problem.',
  'Add one thing from the fridge door. Just a dash.',
  'Add a secret ingredient. The judges get to guess it.',
  'Serve it with a one-line toast.',
  'Present it in your snootiest bartender voice.',
  'No talking until time\u2019s up. Mime only.',
  'Something green has to be involved.',
  'Your drink\u2019s name must be a film title.',
  'It needs a tragic backstory. Tell it when you serve.',
];

const NAME_ADJECTIVES = [
  'Reckless', 'Sneaky', 'Velvet', 'Electric', 'Dizzy', 'Cheeky', 'Midnight', 'Rowdy', 'Sassy', 'Wobbly',
  'Smoky', 'Fancy', 'Lucky', 'Feral', 'Dapper', 'Sparkling', 'Moody', 'Spicy', 'Clumsy', 'Glorious',
];
const NAME_NOUNS = [
  'Flamingo', 'Pirate', 'Hurricane', 'Disco', 'Llama', 'Cactus', 'Penguin', 'Tornado', 'Walrus', 'Sunset',
  'Raccoon', 'Banjo', 'Unicorn', 'Mongoose', 'Wizard', 'Pickle', 'Comet', 'Badger', 'Cowboy', 'Parrot',
];

// A funny, clean drink name. rand(n) -> integer in [0, n); defaults to Math.random.
function randomDrinkName(rand) {
  const pick = (list) => list[(rand ? rand(list.length) : Math.floor(Math.random() * list.length))];
  return `${pick(NAME_ADJECTIVES)} ${pick(NAME_NOUNS)}`;
}

// Tasting notes judges can tick on a drink (up to 2). The index travels in the scores message.
const TASTING_NOTES = [
  'Dangerously drinkable',
  'Would order again',
  'Tastes like a holiday',
  'Brave. Very brave.',
  'Beautifully balanced',
  'Needs more ice',
  'Packs a punch',
  'Sweet tooth approved',
  'Sharp enough to shave with',
  'Garnish of the year',
  'Smells incredible',
  'I have questions',
];

// Player names for the home screen: half puns, half "drunk word + animal". Always at most 20 characters.
const NAME_PUNS = [
  'Tequila Mockingbird', 'Gin Reaper', 'Rum Forrest Rum', 'Whiskey Business', 'Pour Decisions',
  'Obi-Wine Kenobi', 'Martini McFly', 'Bourbon Legend', 'Rye Gosling', 'Absinthe Minded',
  'Sir Sips-a-Lot', 'Mai Tai Fighter', 'Gin Diesel', 'Bellini Eilish', 'Negroni Macaroni',
  'Julep Caesar', 'Spritz Happens', 'Cognac the Barbarian', 'Cider Man', 'Vermouth to Feed',
];
const NAME_DRUNK_WORDS = [
  'Smashed', 'Tipsy', 'Sloshed', 'Pickled', 'Sozzled', 'Buzzed', 'Hammered', 'Wobbly',
  'Woozy', 'Merry', 'Fizzy', 'Plastered', 'Squiffy', 'Tiddly', 'Hungover', 'Blotto',
];
const NAME_ANIMALS = [
  'Panda', 'Otter', 'Flamingo', 'Badger', 'Llama', 'Penguin', 'Walrus', 'Raccoon',
  'Hedgehog', 'Koala', 'Moose', 'Ferret', 'Sloth', 'Pelican', 'Hamster', 'Alpaca',
];
const PLAYER_NAME_MAX = 20;

// rand(n) -> integer in [0, n); defaults to Math.random.
function randomPlayerName(rand) {
  const pick = (list) => list[rand ? rand(list.length) : Math.floor(Math.random() * list.length)];
  const half = rand ? rand(2) : Math.floor(Math.random() * 2);
  const name = half === 0 ? pick(NAME_PUNS) : `${pick(NAME_DRUNK_WORDS)} ${pick(NAME_ANIMALS)}`;
  return name.slice(0, PLAYER_NAME_MAX);
}
