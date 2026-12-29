/* The gardens, drawn as text and drawn SOLVED: the game turns the pieces away when a garden starts.
 *   ─ │ ┌ ┐ └ ┘ ├ ┤ ┬ ┴      pipe pieces, spare ones too
 *   > v < ^                  a tap; the water comes out the way it points
 *   f  a flower (takes water from any side)     o  a lily pond     .  bare earth
 * marks (optional, the same size):  x  bolted down: can't turn, and is right already
 *   a b c  tied: pieces with the same letter turn together        .  nothing
 * loose: how many of the pieces start turned away (0.9 unless given). All rows of a garden are equally long. */
window.LEVELS = [
  {
    name: "First drops", loose: 0.6,
    hint: "Click a pipe to turn it. Bring the water to the flower.",
    map: [
      '>─┐..',
      '..│..',
      '..└─f',
    ],
  },
  {
    name: "Two thirsty flowers",
    hint: "One pipe can water two: some pieces split the water.",
    map: [
      '.f...',
      '.│..f',
      '>┴─┐│',
      '...└┘',
    ],
  },
  {
    name: "Round the pond",
    hint: "Water can't cross the pond. Go around it.",
    map: [
      '>─┬─┐.',
      '..│o└f',
      '.┌┘oo.',
      '.└──f.',
    ],
  },
  {
    name: "Spare pipes",
    hint: "Not every piece is needed. Dripping ends do no harm.",
    map: [
      '┌┬┬┌┌f',
      '┌o┌─┘┌',
      '>─┴┬┐─',
      '┌┌┌f│┌',
      'f───┘┌',
    ],
  },
  {
    name: "Bolted down",
    hint: "Pieces with bolts can't turn, and they are already right.",
    map: [
      '┬.┌v┌─┌',
      '┬─f┤o┬f',
      '┌──┘o┌│',
      '│┌──┬f│',
      '└┴f─└─┘',
    ],
    marks: [
      '.......',
      '...x...',
      '.......',
      '....x..',
      '.......',
    ],
  },
  {
    name: "Tied together",
    hint: "Pieces with the same ribbon turn together.",
    map: [
      '┌─┌─┐of',
      'f┐├┐└─┘',
      '┌└┤└─f┌',
      '┬f│┬┬┬┬',
      '>┴┘.┌┬┬',
    ],
    marks: [
      '..a.a..',
      '...b..b',
      '.......',
      '.......',
      '.......',
    ],
  },
  {
    name: "Two taps",
    hint: "Two taps, one garden. Which flower belongs to which?",
    map: [
      'f┐┌─f┬┌┌',
      '>┤│─┬┌─┬',
      '┬└┴f┬┌─┐',
      '┬┌┌┬┬│┌f',
      'f┐┬.┌┴─<',
      'o└──┴─f.',
    ],
  },
  {
    name: "The whole garden",
    hint: "Two taps, bolts, ribbons, eight flowers. Take your time.",
    map: [
      '>┐┌f┌─┬──f',
      '┌┤┌└┤┌f─┬┬',
      '│f┌┌┘oo┌f┬',
      '│┬┬│f┐─│┬┬',
      'f.┌│─└─┤┌f',
      'o┌─└───┴┴<',
    ],
    marks: [
      '......a...',
      'bx......c.',
      '...c......',
      '..........',
      '.......xb.',
      '...a......',
    ],
  },
];
