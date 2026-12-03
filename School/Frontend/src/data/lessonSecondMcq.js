// Second practice question for each published lesson, written from that lesson's notes and board tip.
// Option order here does not matter: options are shuffled per lesson when shown. Index 0 is the answer.

const q = (stem, answer, wrong, explanation) => ({
  stem,
  options: [answer, ...wrong],
  correctIndex: 0,
  explanation,
});

// Class 9 and Class 10 English grammar share the same lesson topics, so they share questions.
const DETERMINERS = q(
  "Choose the correct option: 'Each of the students ___ given a separate desk.'",
  "was",
  ["were", "are", "have been"],
  "'Each' takes a singular verb, so 'was' is correct even though 'students' is plural."
);
const TENSES = q(
  "Fill in the blank: 'She ___ in Delhi since 2019.'",
  "has lived",
  ["lived", "is living", "had lived"],
  "'Since' with a starting point that continues to now needs the present perfect: 'has lived'."
);
const MODALS = q(
  "Which modal fits: 'You ___ wear a helmet while riding. It is the law.'",
  "must",
  ["might", "could", "may"],
  "A legal rule is a compulsion, and compulsion is expressed with 'must'."
);
const CONCORD = q(
  "Choose the correct verb: 'The teacher, along with her students, ___ going on the trip.'",
  "is",
  ["are", "were", "have been"],
  "With 'along with', the verb agrees with the first subject, 'the teacher', which is singular."
);
const REPORTED_COMMANDS = q(
  "Choose the correct indirect speech: The doctor said to me, \"Don't eat junk food.\"",
  "The doctor advised me not to eat junk food.",
  [
    "The doctor said me that don't eat junk food.",
    "The doctor advised me to not eating junk food.",
    "The doctor told that I should not ate junk food.",
  ],
  "A negative command uses a fitting reporting verb (advised) + object + 'not to' + base verb."
);
const REPORTED_STATEMENTS = q(
  "Choose the correct indirect speech: He said, \"I will meet you tomorrow.\"",
  "He said that he would meet me the next day.",
  [
    "He said that he will meet me tomorrow.",
    "He said that I would meet him the next day.",
    "He said that he would meet me tomorrow.",
  ],
  "Three changes are needed: pronouns (I → he, you → me), tense (will → would) and time word (tomorrow → the next day)."
);
const REPORTED_QUESTIONS = q(
  "Choose the correct indirect speech: She asked me, \"Are you coming to the party?\"",
  "She asked me if I was coming to the party.",
  [
    "She asked me was I coming to the party.",
    "She asked me if I was coming to the party?",
    "She asked me that I am coming to the party.",
  ],
  "A yes/no question takes 'if' or 'whether', statement word order (I was), a backshifted tense and a full stop, not a question mark."
);
const GAP_FILLING = q(
  "Editing task: find and correct the error. 'She have finished her homework already.'",
  "have → has",
  ["finished → finishing", "her → his", "already → yet"],
  "The subject 'She' is singular, so the helping verb must be 'has'. Write the error and its correction side by side."
);

export const LESSON_SECOND_MCQS = {
  // Class 10 English
  "c10-english-ch01-t01": DETERMINERS,
  "c10-english-ch01-t02": TENSES,
  "c10-english-ch01-t03": MODALS,
  "c10-english-ch01-t04": CONCORD,
  "c10-english-ch01-t05": REPORTED_COMMANDS,
  "c10-english-ch01-t06": REPORTED_STATEMENTS,
  "c10-english-ch01-t07": REPORTED_QUESTIONS,
  "c10-english-ch01-t08": GAP_FILLING,

  // Class 9 English
  "c9-english-ch01-t01": q(
    "Choose the correct article: 'He is ___ honest man.'",
    "an",
    ["a", "the", "no article"],
    "'Honest' begins with a vowel sound (the h is silent), so it takes 'an'. The choice depends on the sound, not the letter."
  ),
  "c9-english-ch01-t02": TENSES,
  "c9-english-ch01-t03": q(
    "Which modal shows the strongest certainty: 'The lights are on, so they ___ be at home.'",
    "must",
    ["might", "may", "could"],
    "For certainty the scale runs might < may < must. The lights being on is strong evidence, so 'must'."
  ),
  "c9-english-ch01-t04": CONCORD,
  "c9-english-ch01-t05": REPORTED_COMMANDS,
  "c9-english-ch01-t06": q(
    "Choose the correct indirect speech: The teacher said, \"The Earth revolves around the Sun.\"",
    "The teacher said that the Earth revolves around the Sun.",
    [
      "The teacher said that the Earth revolved around the Sun.",
      "The teacher said that the Earth had revolved around the Sun.",
      "The teacher said the Earth is revolving around the Sun.",
    ],
    "A universal truth keeps its tense in indirect speech, so 'revolves' does not change."
  ),
  "c9-english-ch01-t07": REPORTED_QUESTIONS,
  "c9-english-ch01-t08": q(
    "Transformation: change to passive voice. 'The chef cooked a delicious meal.'",
    "A delicious meal was cooked by the chef.",
    [
      "A delicious meal is cooked by the chef.",
      "A delicious meal was cook by the chef.",
      "The chef was cooked a delicious meal.",
    ],
    "A transformation keeps the meaning and tense: simple past active becomes 'was + past participle' in the passive."
  ),

  // Class 10 Information Technology
  "c10-information-technology-ch01-t01": q(
    "Raj uses long, complicated words his team does not understand. Which of the 7 Cs is he missing?",
    "Clarity",
    ["Courtesy", "Completeness", "Correctness"],
    "Clarity means using simple, specific words the listener understands. Missing any one of the 7 Cs can cause miscommunication."
  ),
  "c10-information-technology-ch01-t02": q(
    "Priya studies hard only to win the school's best-student trophy. What type of motivation is this?",
    "External (extrinsic) motivation",
    ["Internal (intrinsic) motivation", "Self-awareness", "Self-regulation"],
    "Working for a reward such as a prize or award is external motivation. Studying for the joy of learning would be internal."
  ),
  "c10-information-technology-ch01-t03": q(
    "A program pretends to be a free game but secretly lets an attacker into the computer. What is it?",
    "A Trojan Horse",
    ["A worm", "A firewall", "A backup utility"],
    "A Trojan Horse disguises itself as useful software. A worm, by contrast, copies itself and spreads on its own."
  ),
  "c10-information-technology-ch01-t04": q(
    "Meena's bakery is doing well, so she opens two more branches in nearby towns. Which career stage is this?",
    "Grow",
    ["Enter", "Survive", "Exit"],
    "The stages are Enter → Survive → Grow. Expanding with new branches is the Grow stage."
  ),
  "c10-information-technology-ch01-t05": q(
    "How many Sustainable Development Goals are there, and who adopted them?",
    "17, adopted by the United Nations",
    ["15, adopted by the World Bank", "17, adopted by NITI Aayog", "21, adopted by the United Nations"],
    "The United Nations adopted 17 Sustainable Development Goals in 2015, to be met by 2030."
  ),

  // Class 10 Mathematics
  "c10-mathematics-ch01-t01": q(
    "Why can 4ⁿ never end with the digit 0 for any natural number n?",
    "Its prime factorisation (2²ⁿ) has no factor of 5",
    ["4ⁿ is always an odd number", "4ⁿ is always a perfect cube", "4ⁿ always ends in 4"],
    "A number ending in 0 must have both 2 and 5 as prime factors. 4ⁿ = 2²ⁿ has only 2s, and factorisation is unique."
  ),
  "c10-mathematics-ch01-t02": q(
    "The HCF of 26 and 91 is 13. What is their LCM?",
    "182",
    ["2366", "91", "117"],
    "HCF × LCM = a × b for two numbers, so LCM = (26 × 91) ÷ 13 = 2366 ÷ 13 = 182."
  ),
  "c10-mathematics-ch01-t03": q(
    "In the proof that √2 is irrational, from 2b² = a² we conclude 2 divides a. Why?",
    "If a prime divides a², it must divide a",
    ["Every square number is even", "a and b are both even from the start", "√2 is close to 1.414"],
    "2 is prime, and if a prime p divides a², then p divides a. This step leads to the contradiction with a and b being coprime."
  ),

  // Class 10 Science
  "c10-science-ch01-t01": q(
    "Why is a magnesium ribbon cleaned with sandpaper before burning it?",
    "To remove the oxide layer so magnesium can react with oxygen",
    [
      "To make the ribbon burn with a brighter flame",
      "To increase the mass of the ribbon",
      "To remove moisture that would put out the flame",
    ],
    "Magnesium in air gets a protective layer of magnesium oxide. Rubbing it off exposes fresh metal that can burn."
  ),
  "c10-science-ch01-t02": q(
    "A student balances H₂ + O₂ → H₂O by writing H₂ + O₂ → H₂O₂. What is wrong with this?",
    "Changing the formula makes a different substance (hydrogen peroxide)",
    [
      "Nothing, it is now balanced correctly",
      "Oxygen should be written as O, not O₂",
      "State symbols are missing, so it cannot be balanced",
    ],
    "Only the coefficients in front may change. The correct balanced equation is 2H₂ + O₂ → 2H₂O."
  ),
  "c10-science-ch01-t03": q(
    "Calcium hydroxide used in whitewash reacts with CO₂ in air to form a shiny finish. What is formed?",
    "Calcium carbonate (CaCO₃)",
    ["Calcium oxide (CaO)", "Calcium chloride (CaCl₂)", "Calcium sulphate (CaSO₄)"],
    "Ca(OH)₂ + CO₂ → CaCO₃ + H₂O. This slow combination reaction gives the walls their shine in two to three days."
  ),
  "c10-science-ch01-t04": q(
    "In the electrolysis of water, at which electrode does hydrogen collect, and in what volume compared with oxygen?",
    "At the negative electrode, double the volume of oxygen",
    [
      "At the positive electrode, double the volume of oxygen",
      "At the negative electrode, half the volume of oxygen",
      "At the positive electrode, equal to the volume of oxygen",
    ],
    "Water (H₂O) has two hydrogen atoms per oxygen atom, so hydrogen collects at the cathode (negative) in twice the volume."
  ),
  "c10-science-ch01-t05": q(
    "Na₂SO₄ + BaCl₂ → BaSO₄ + 2NaCl forms a white precipitate. What type of reaction is this?",
    "Double displacement (precipitation)",
    ["Displacement", "Combination", "Decomposition"],
    "Two compounds exchange ions, and insoluble BaSO₄ settles as a precipitate. A free element plus a compound would be displacement instead."
  ),
  "c10-science-ch01-t06": q(
    "In ZnO + C → Zn + CO, which substance is oxidised?",
    "Carbon (C)",
    ["Zinc oxide (ZnO)", "Zinc (Zn)", "Carbon monoxide (CO)"],
    "Track oxygen: carbon gains oxygen to become CO, so carbon is oxidised. ZnO loses oxygen, so it is reduced."
  ),
  "c10-science-ch01-t07": q(
    "Iron gates are painted regularly. Which change does this mainly prevent?",
    "Rusting, by keeping out air and moisture",
    [
      "Rancidity, by stopping oxidation of oils",
      "Iron dissolving in rainwater",
      "Iron turning into a non-metal",
    ],
    "Rusting is corrosion of iron by oxygen and moisture. Paint forms a barrier that keeps both away from the metal."
  ),

  // Class 8 English
  "c8-english-ch01-t01": q(
    "In 'The Wit that Won Hearts', what upsets the king at the start of the story?",
    "The queen yawns while he is speaking",
    ["Tenali Raman insults him in court", "The queen refuses to attend a feast", "A minister steals from the treasury"],
    "The queen's yawn offends the king. Tenali restores peace with wit rather than anger."
  ),
  "c8-english-ch01-t02": q(
    "In 'A Concrete Example', what is the irony at the end of the poem?",
    "The speaker steps on the tiny flower that Mrs Jones loves",
    [
      "Mrs Jones plants a large tree in her rock garden",
      "The speaker builds a concrete wall around the flowers",
      "Mrs Jones gives away all her stones",
    ],
    "The speaker sets out to admire the garden but crushes the flower underfoot. The title is also a pun on 'concrete'."
  ),
  "c8-english-ch01-t03": q(
    "In 'Wisdom Paves the Way', how do the four friends describe a camel they have never seen?",
    "By reading clues left on the path it walked",
    [
      "By asking the merchant for every detail",
      "By guessing until one guess is right",
      "By following the camel to the palace",
    ],
    "They read the camel's tracks and signs. The merchant wrongly accuses them, but their reasoning wins over the king."
  ),

  // Class 8 Mathematics
  "c8-mathematics-ch01-t01": q(
    "Why does locker number 12 end up closed in the locker puzzle?",
    "12 has 6 factors, an even number of toggles",
    ["12 is an even number", "12 is not a multiple of 3", "12 has exactly 2 factors"],
    "Each factor toggles the locker once. 12 has factors 1, 2, 3, 4, 6, 12: six toggles, so it ends closed. Only squares have an odd count."
  ),
  "c8-mathematics-ch01-t02": q(
    "What is the sum of the first 8 odd numbers (1 + 3 + 5 + … + 15)?",
    "64",
    ["56", "72", "120"],
    "The sum of the first n odd numbers is n². With n = 8, the sum is 8² = 64."
  ),
  "c8-mathematics-ch01-t03": q(
    "Using prime factorisation, which of these is a perfect square?",
    "324",
    ["288", "180", "250"],
    "324 = 2 × 2 × 3 × 3 × 3 × 3: every prime pairs up. 288 = 2⁵ × 3² leaves a 2 unpaired, so it is not a square."
  ),
  "c8-mathematics-ch01-t04": q(
    "Which of these is a perfect cube?",
    "216",
    ["144", "100", "196"],
    "216 = 2 × 2 × 2 × 3 × 3 × 3: the prime factors form groups of three, so 216 = 6³."
  ),
  "c8-mathematics-ch02-t01": q(
    "A paper is 0.1 mm thick. About how thick is it after 10 folds?",
    "102.4 mm (about 10 cm)",
    ["1 mm", "2 mm", "10.24 mm"],
    "10 folds multiply the thickness by 2¹⁰ = 1024, so 0.1 mm × 1024 = 102.4 mm, about 10 cm."
  ),
  "c8-mathematics-ch02-t02": q(
    "Simplify 2⁴ × 5⁴.",
    "10⁴",
    ["10⁸", "7⁴", "10¹⁶"],
    "When the exponents match, mᵃ × nᵃ = (mn)ᵃ, so 2⁴ × 5⁴ = (2 × 5)⁴ = 10⁴."
  ),
  "c8-mathematics-ch02-t03": q(
    "A lock has 4 dials, each with digits 0 to 9. How many different codes are possible?",
    "10⁴ = 10,000",
    ["4 × 10 = 40", "4¹⁰", "10 × 9 × 8 × 7 = 5040"],
    "Each dial has 10 choices and digits can repeat, so the count is 10 × 10 × 10 × 10 = 10⁴."
  ),
  "c8-mathematics-ch02-t04": q(
    "Which is larger: 3.2 × 10⁵ or 9.8 × 10⁴?",
    "3.2 × 10⁵",
    ["9.8 × 10⁴", "They are equal", "Cannot be compared without a calculator"],
    "In standard form, compare the powers of 10 first: 10⁵ is bigger than 10⁴, so 3.2 × 10⁵ (320,000) wins."
  ),
  "c8-mathematics-ch02-t05": q(
    "Which of these shows exponential growth?",
    "A population that doubles every year",
    [
      "A salary that rises by ₹500 every year",
      "A plant that grows 2 cm every week",
      "A tank that fills by 10 litres every minute",
    ],
    "Exponential growth multiplies by a fixed factor each step. Adding a fixed amount each step is linear growth."
  ),

  // Class 8 Science
  "c8-science-ch01-t01": q(
    "In the 'root and kite' idea of science, what does the root stand for?",
    "Grounded, careful observation",
    ["Creative, imaginative thinking", "Memorising facts from the textbook", "Collecting expensive equipment"],
    "Root is grounded observation and kite is creative thinking. Good science needs both."
  ),
  "c8-science-ch01-t02": q(
    "You test whether temperature affects how fast sugar dissolves. Which must you keep the same?",
    "The amount of sugar and water, and the stirring",
    [
      "Nothing, change everything together",
      "Only the colour of the glass",
      "The temperature of the water",
    ],
    "Change only the variable you are testing (temperature) and keep all others fixed, so any difference is caused by temperature."
  ),
  "c8-science-ch01-t03": q(
    "In the puri investigation, which of these is a scientific question you can test?",
    "Does the thickness of the dough change how much the puri puffs?",
    ["Are puris tastier than rotis?", "Who invented the puri?", "Should puris be eaten every day?"],
    "A scientific question names something you can change (dough thickness) and something you can observe or measure (puffing)."
  ),

  // Class 9 Mathematics
  "c9-mathematics-ch01-t01": q(
    "Which of these is a rational number between 3/5 and 4/5?",
    "7/10",
    ["4/10", "9/10", "1/5"],
    "Write both with denominator 10: 6/10 and 8/10. 7/10 lies between them. 4/10 and 1/5 are smaller, 9/10 is larger."
  ),
  "c9-mathematics-ch01-t02": q(
    "Which of these numbers is irrational?",
    "√3",
    ["√9", "0.75", "22/7"],
    "√3 cannot be written as p/q. √9 = 3 and 0.75 = 3/4 are rational, and 22/7 is itself a fraction, only an approximation of π."
  ),
  "c9-mathematics-ch01-t03": q(
    "Write 0.333… (0.3 recurring) in the form p/q.",
    "1/3",
    ["3/10", "33/100", "3/100"],
    "Let x = 0.333…. Then 10x = 3.333…, and subtracting gives 9x = 3, so x = 1/3."
  ),
  "c9-mathematics-ch01-t04": q(
    "What is 2 + √3, a rational number plus an irrational number?",
    "Irrational",
    ["Rational", "An integer", "Zero"],
    "A rational number plus an irrational number is always irrational."
  ),
  "c9-mathematics-ch01-t05": q(
    "What is the value of 8^(2/3)?",
    "4",
    ["16/3", "2", "64"],
    "a^(m/n) = (ⁿ√a)^m, so 8^(2/3) = (∛8)² = 2² = 4."
  ),

  // Class 9 Science
  "c9-science-ch01-t01": q(
    "A few crystals of potassium permanganate can colour a large volume of water. What does this show?",
    "Matter is made of very large numbers of extremely small particles",
    [
      "Potassium permanganate is a gas",
      "Water particles change colour by themselves",
      "Matter is continuous, with no particles",
    ],
    "Even after many dilutions the colour remains, so one crystal must contain millions of tiny particles."
  ),
  "c9-science-ch01-t02": q(
    "A drop of ink spreads faster in hot water than in cold water. Why?",
    "Particles move faster at higher temperature, so diffusion is quicker",
    [
      "Hot water has no space between its particles",
      "Ink particles grow bigger in hot water",
      "Cold water particles do not move at all",
    ],
    "Heating gives particles more kinetic energy, so they mix faster. Cold water particles still move, just more slowly."
  ),
  "c9-science-ch01-t03": q(
    "Why can gas cylinders for cooking hold a large amount of gas in a small volume?",
    "Gases are highly compressible because their particles are far apart",
    [
      "Gas particles become smaller under pressure",
      "Gases have a fixed shape and volume",
      "Gas particles stop moving inside the cylinder",
    ],
    "Gas particles have lots of space between them, so pressure can push them much closer together."
  ),
  "c9-science-ch01-t04": q(
    "Convert 25 °C to the Kelvin scale.",
    "298 K",
    ["248 K", "25 K", "273 K"],
    "K = °C + 273, so 25 + 273 = 298 K."
  ),
  "c9-science-ch01-t05": q(
    "How can a gas be turned into a liquid?",
    "By applying pressure and lowering the temperature",
    [
      "By lowering pressure and raising the temperature",
      "By raising the temperature alone",
      "By adding more of the same gas at low pressure",
    ],
    "Pressure pushes particles together and cooling slows them down, so the attractions can hold them as a liquid."
  ),
  "c9-science-ch01-t06": q(
    "Why is evaporation called a surface phenomenon?",
    "Only particles at the surface escape into the air",
    [
      "It happens only at the boiling point",
      "Particles leave from the whole liquid at once",
      "It needs the surface to be heated directly",
    ],
    "Surface particles with enough energy break away into vapour. That is why a larger surface area speeds it up."
  ),
  "c9-science-ch01-t07": q(
    "Why does water stored in an earthen pot (matka) stay cool in summer?",
    "Water seeping through the pores evaporates and takes heat from the pot",
    [
      "Clay reacts with water to make it cold",
      "The pot reflects all sunlight away",
      "Clay blocks air from reaching the water",
    ],
    "Evaporation takes energy from the surroundings, so the pot and the water inside it cool down."
  ),
};
