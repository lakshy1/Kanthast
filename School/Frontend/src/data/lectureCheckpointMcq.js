// Topic-matched End-of-Lecture Concept Check MCQs for Kanthast School (Classes VIII–X)
// 1. Exact lessonId lookup for all 53 published videos in lesson-manifest.json
// 2. Broad topic keyword matching for other NCERT lessons
// 3. Topic-aware fallback so every lesson displays a meaningful concept check

const DETERMINERS_MCQ = {
  stem: "Which determiner correctly completes the sentence: 'There isn't ___ milk left in the jug'?",
  options: ["many", "much", "a few", "several"],
  correctIndex: 1,
  explanation: "'Milk' is an uncountable noun, and 'much' is used with uncountable nouns in negative and interrogative sentences.",
};

const TENSES_MCQ = {
  stem: "Choose the correct verb form: 'By the time we reached the station, the train ___.'",
  options: ["already leaves", "had already left", "has already left", "is leaving"],
  correctIndex: 1,
  explanation: "The past perfect ('had already left') is used for an action completed before another past action ('reached').",
};

const MODALS_MCQ = {
  stem: "Which modal verb expresses a polite request: '___ you please pass the notebook?'",
  options: ["Must", "Could", "Should", "Might"],
  correctIndex: 1,
  explanation: "'Could' and 'Would' are standard modals for polite requests; 'must' expresses compulsion and 'should' gives advice.",
};

const CONCORD_MCQ = {
  stem: "Pick the grammatically correct sentence following subject-verb concord:",
  options: [
    "Neither the teacher nor the students was late.",
    "Neither the teacher nor the students were late.",
    "Each of the players have a jersey.",
    "Mathematics are my favourite subject.",
  ],
  correctIndex: 1,
  explanation: "With 'neither...nor', the verb agrees with the nearer subject ('students' → plural 'were'). 'Each' and 'Mathematics' take singular verbs.",
};

const REPORTED_COMMANDS_MCQ = {
  stem: "Convert to indirect speech: He said to me, 'Open the window.'",
  options: [
    "He told me that open the window.",
    "He ordered me to open the window.",
    "He asked me opening the window.",
    "He said me open the window.",
  ],
  correctIndex: 1,
  explanation: "Imperative sentences (commands/requests) use reporting verbs like 'ordered', 'requested', or 'advised' followed by an infinitive ('to open').",
};

const REPORTED_STATEMENTS_MCQ = {
  stem: "Convert to indirect speech: She said, 'I am reading a novel now.'",
  options: [
    "She said that she is reading a novel now.",
    "She said that she was reading a novel then.",
    "She asked that she was reading a novel.",
    "She told that I was reading a novel then.",
  ],
  correctIndex: 1,
  explanation: "When the reporting verb ('said') is in past tense, present continuous shifts to past continuous and 'now' becomes 'then'.",
};

const REPORTED_QUESTIONS_MCQ = {
  stem: "Convert to indirect speech: He asked me, 'Where do you live?'",
  options: [
    "He asked me where did I live.",
    "He asked me where I lived.",
    "He asked me that where I lived.",
    "He inquired me where do I live.",
  ],
  correctIndex: 1,
  explanation: "In reported questions, word order becomes subject + verb (statement order) without 'do/did' or a question mark.",
};

const GAP_FILLING_MCQ = {
  stem: "Before transforming or editing a sentence in a gap-filling exercise, what should you check first?",
  options: [
    "Only the punctuation at the end",
    "The tense, subject number, and surrounding context clue",
    "Replace every verb with passive voice",
    "Only look at the first word of the passage",
  ],
  correctIndex: 1,
  explanation: "Context determines tense consistency, pronoun reference, prepositions, and subject-verb agreement across the whole sentence.",
};

const EXACT_LESSON_MCQS = {
  // Class 10 English
  "c10-english-ch01-t01": DETERMINERS_MCQ,
  "c10-english-ch01-t02": TENSES_MCQ,
  "c10-english-ch01-t03": MODALS_MCQ,
  "c10-english-ch01-t04": CONCORD_MCQ,
  "c10-english-ch01-t05": REPORTED_COMMANDS_MCQ,
  "c10-english-ch01-t06": REPORTED_STATEMENTS_MCQ,
  "c10-english-ch01-t07": REPORTED_QUESTIONS_MCQ,
  "c10-english-ch01-t08": GAP_FILLING_MCQ,

  // Class 9 English
  "c9-english-ch01-t01": DETERMINERS_MCQ,
  "c9-english-ch01-t02": TENSES_MCQ,
  "c9-english-ch01-t03": MODALS_MCQ,
  "c9-english-ch01-t04": CONCORD_MCQ,
  "c9-english-ch01-t05": REPORTED_COMMANDS_MCQ,
  "c9-english-ch01-t06": REPORTED_STATEMENTS_MCQ,
  "c9-english-ch01-t07": REPORTED_QUESTIONS_MCQ,
  "c9-english-ch01-t08": GAP_FILLING_MCQ,

  // Class 10 Information Technology (Employability Skills)
  "c10-information-technology-ch01-t01": {
    stem: "Which element completes the communication cycle so the sender knows the message was understood accurately?",
    options: ["Noise", "Encoding", "Feedback", "Channel"],
    correctIndex: 2,
    explanation: "Feedback is the receiver's response back to the sender, confirming whether the message was understood as intended.",
  },
  "c10-information-technology-ch01-t02": {
    stem: "In self-management, which approach best describes SMART goal setting?",
    options: [
      "Simple, Minimal, Abstract, Random, Timely",
      "Specific, Measurable, Achievable, Realistic, Time-bound",
      "Short, Mechanical, Automatic, Rigid, Technical",
      "Slow, Manual, Active, Reliable, Tactical",
    ],
    correctIndex: 1,
    explanation: "SMART goals are Specific, Measurable, Achievable, Realistic, and Time-bound so progress can be tracked clearly.",
  },
  "c10-information-technology-ch01-t03": {
    stem: "Why should regular backups and strong passwords be maintained as basic ICT hygiene?",
    options: [
      "They permanently increase monitor refresh rates",
      "They protect personal data from accidental loss and unauthorized access",
      "They turn an offline computer into an internet server",
      "They disable the operating system firewall",
    ],
    correctIndex: 1,
    explanation: "Strong unique passwords block unauthorized access while backups ensure data recovery after hardware failure or malware.",
  },
  "c10-information-technology-ch01-t04": {
    stem: "Which quality distinguishes an entrepreneur when identifying a business opportunity?",
    options: [
      "Avoiding all calculated risks and waiting for instructions",
      "Spotting an unmet customer need and organizing resources innovatively",
      "Copying existing prices without checking market demand",
      "Ignoring customer feedback after launch",
    ],
    correctIndex: 1,
    explanation: "Entrepreneurs identify societal/market problems, innovate solutions, and take calculated risks to create value.",
  },
  "c10-information-technology-ch01-t05": {
    stem: "What is the primary focus of 'Green Skills' in sustainable development?",
    options: [
      "Maximizing single-use plastic production",
      "Reducing environmental impact through conservation, clean energy, and waste reduction",
      "Replacing all public transport with private fuel vehicles",
      "Increasing thermal coal dependency",
    ],
    correctIndex: 1,
    explanation: "Green skills equip learners to protect ecosystems, conserve energy/water, and minimize pollution across jobs and daily life.",
  },

  // Class 10 Mathematics (Real Numbers)
  "c10-mathematics-ch01-t01": {
    stem: "According to the Fundamental Theorem of Arithmetic, every composite number can be expressed as a product of primes:",
    options: [
      "In infinitely many different prime combinations",
      "Uniquely, apart from the order in which the prime factors occur",
      "Only if the number is even",
      "Using composite factors only",
    ],
    correctIndex: 1,
    explanation: "Prime factorisation of any composite integer is unique up to the ordering of its prime factors.",
  },
  "c10-mathematics-ch01-t02": {
    stem: "For any two positive integers a and b, what is the relation between HCF(a, b) and LCM(a, b)?",
    options: [
      "HCF + LCM = a × b",
      "HCF × LCM = a × b",
      "HCF × LCM = a ÷ b",
      "HCF − LCM = a + b",
    ],
    correctIndex: 1,
    explanation: "For two positive integers a and b, HCF(a, b) × LCM(a, b) always equals a × b.",
  },
  "c10-mathematics-ch01-t03": {
    stem: "When proving √2 is irrational by contradiction, we assume √2 = a/b (coprime integers, b ≠ 0) and reach a contradiction because:",
    options: [
      "Both a and b turn out to have a common factor of 2",
      "a becomes negative",
      "b becomes equal to 1 always",
      "√2 equals zero",
    ],
    correctIndex: 0,
    explanation: "Showing 2 divides both a and b contradicts the assumption that a and b are coprime, proving √2 cannot be rational.",
  },

  // Class 10 Science (Chemical Reactions and Equations)
  "c10-science-ch01-t01": {
    stem: "Which observation strongly indicates that a chemical reaction has taken place?",
    options: [
      "Only cutting a sheet of paper into halves",
      "Evolution of a gas, precipitate formation, colour change, or temperature change",
      "Melting an ice cube back into liquid water",
      "Dissolving table salt gently without heat",
    ],
    correctIndex: 1,
    explanation: "Chemical changes form new substances, typically accompanied by gas evolution, precipitate formation, or heat/colour change.",
  },
  "c10-science-ch01-t02": {
    stem: "Why must every chemical equation be balanced?",
    options: [
      "To increase the speed of reaction",
      "To satisfy the Law of Conservation of Mass",
      "To turn solids into gases",
      "To eliminate reaction products",
    ],
    correctIndex: 1,
    explanation: "Matter is neither created nor destroyed in a chemical reaction, so atom counts for every element must stay equal on both sides.",
  },
  "c10-science-ch01-t03": {
    stem: "Quick lime (CaO) reacts vigorously with water to form slaked lime Ca(OH)₂ and releases heat. This is an example of:",
    options: [
      "Endothermic decomposition reaction",
      "Exothermic combination reaction",
      "Double displacement reaction",
      "Thermal decomposition",
    ],
    correctIndex: 1,
    explanation: "Two reactants (CaO + H₂O) combine to form a single product Ca(OH)₂ while releasing heat (exothermic).",
  },
  "c10-science-ch01-t04": {
    stem: "Heating ferrous sulphate crystals breaks them down into Fe₂O₃, SO₂, and SO₃. Which type of reaction is this?",
    options: [
      "Combination reaction",
      "Thermal decomposition reaction",
      "Displacement reaction",
      "Neutralisation reaction",
    ],
    correctIndex: 1,
    explanation: "A single reactant breaks down into simpler products using heat energy — classic thermal decomposition.",
  },
  "c10-science-ch01-t05": {
    stem: "When iron nails are placed in CuSO₄ solution, the blue colour fades to light green because:",
    options: [
      "Copper displaces iron",
      "More reactive iron displaces copper from CuSO₄ to form FeSO₄",
      "CuSO₄ evaporates immediately",
      "Double displacement removes oxygen",
    ],
    correctIndex: 1,
    explanation: "Fe + CuSO₄ → FeSO₄ (green) + Cu (reddish-brown deposit) is a single displacement reaction driven by higher reactivity of Fe.",
  },
  "c10-science-ch01-t06": {
    stem: "In the reaction CuO + H₂ → Cu + H₂O, which substance is oxidised and which is reduced?",
    options: [
      "CuO is oxidised; H₂ is reduced",
      "H₂ is oxidised (gains O); CuO is reduced (loses O)",
      "Both CuO and H₂ are oxidised",
      "Neither changes oxidation state",
    ],
    correctIndex: 1,
    explanation: "CuO loses oxygen (reduction) to form Cu, while H₂ gains oxygen (oxidation) to form H₂O — a redox reaction.",
  },
  "c10-science-ch01-t07": {
    stem: "Why are potato chips packets flushed with nitrogen gas?",
    options: [
      "To make the chips heavier",
      "To prevent oxidation of fats/oils that causes rancidity",
      "To add salty flavour chemically",
      "To accelerate moisture absorption",
    ],
    correctIndex: 1,
    explanation: "Nitrogen is unreactive and displaces oxygen, preventing fats and oils from oxidising and turning rancid.",
  },

  // Class 8 English (Unit 1: Wit and Wisdom)
  "c8-english-ch01-t01": {
    stem: "What central theme is highlighted in stories of 'Wit and Wisdom' like 'The Wit that Won Hearts'?",
    options: [
      "Physical force always solves conflicts better than thought",
      "Calm intelligence, empathy, and quick thinking can win over stubborn opposition",
      "Avoiding communication is the best leadership habit",
      "Wealth alone decides who is wise",
    ],
    correctIndex: 1,
    explanation: "Wit paired with empathy resolves tension peacefully and wins trust where anger or force fails.",
  },
  "c8-english-ch01-t02": {
    stem: "In Reginald Arkell's poem 'A Concrete Example', what gentle irony does the poem highlight?",
    options: [
      "A garden flourishes only on solid concrete slabs",
      "A person can miss genuine natural beauty when overly rigid or literal-minded",
      "Concrete is softer than soil for planting roses",
      "Poetry cannot use wordplay",
    ],
    correctIndex: 1,
    explanation: "Arkell uses playful wordplay around 'concrete' vs living gardens to contrast rigid thinking with living nature.",
  },
  "c8-english-ch01-t03": {
    stem: "How does 'Wisdom Paves the Way' show problem-solving in action?",
    options: [
      "By ignoring every obstacle until it disappears",
      "By observing carefully, thinking ahead, and finding a clever practical solution",
      "By guessing blindly under pressure",
      "By refusing advice from experienced elders",
    ],
    correctIndex: 1,
    explanation: "Careful observation and foresight turn seemingly impossible obstacles into solvable steps.",
  },

  // Class 8 Mathematics (A Square and A Cube)
  "c8-mathematics-ch01-t01": {
    stem: "In the classic Locker Puzzle, which locker numbers stay open at the end?",
    options: [
      "All prime-numbered lockers",
      "Only lockers numbered with perfect squares (1, 4, 9, 16…)",
      "Only even-numbered lockers",
      "Every multiple of 3",
    ],
    correctIndex: 1,
    explanation: "Only perfect squares have an odd number of factors, so they get toggled an odd number of times and remain open.",
  },
  "c8-mathematics-ch01-t02": {
    stem: "Which digit can NEVER appear at the units place of a perfect square?",
    options: ["1", "4", "7", "9"],
    correctIndex: 2,
    explanation: "Squares of digits 0–9 end only in 0, 1, 4, 5, 6, or 9 — never 2, 3, 7, or 8.",
  },
  "c8-mathematics-ch01-t03": {
    stem: "Between which two consecutive whole numbers does √50 lie?",
    options: ["5 and 6", "6 and 7", "7 and 8", "8 and 9"],
    correctIndex: 2,
    explanation: "Since 7² = 49 and 8² = 64, √50 lies just above 7, between 7 and 8.",
  },
  "c8-mathematics-ch01-t04": {
    stem: "What makes 1729 famous as the Hardy–Ramanujan taxicab number?",
    options: [
      "It is the largest prime number under 2000",
      "It is the smallest number expressible as the sum of two cubes in two different ways",
      "It is both a square and a cube",
      "It is divisible by every single-digit prime",
    ],
    correctIndex: 1,
    explanation: "1729 = 1³ + 12³ = 9³ + 10³, the smallest number representable as a sum of two positive cubes in two distinct ways.",
  },
  "c8-mathematics-ch02-t01": {
    stem: "A sheet is 0.5 mm thick and every fold doubles the thickness. How thick is it after 6 folds?",
    options: ["3 mm", "6 mm", "18 mm", "32 mm"],
    correctIndex: 3,
    explanation: "Each fold doubles, so 6 folds give 2⁶ × 0.5 = 64 × 0.5 = 32 mm. It is not 6 × 0.5, because doubling is repeated multiplication, not repeated addition.",
  },
  "c8-mathematics-ch02-t02": {
    stem: "What is 5² × 5³?",
    options: ["5⁵ = 3125", "5⁶ = 15625", "10⁵ = 100000", "25⁵ = 9765625"],
    correctIndex: 0,
    explanation: "For the same base, add the exponents: 5² × 5³ = 5²⁺³ = 5⁵ = 3125. The base stays 5, and the exponents are added, not multiplied.",
  },
  "c8-mathematics-ch02-t03": {
    stem: "What is the value of 3⁻²?",
    options: ["−9", "1/6", "1/9", "9"],
    correctIndex: 2,
    explanation: "A negative exponent means the reciprocal of the positive power: 3⁻² = 1/3² = 1/9. A negative exponent makes a fraction, not a negative number, so 3⁻² is not −9.",
  },

  "c8-mathematics-ch02-t04": {
    stem: "Write 7,20,000 in scientific notation.",
    options: ["72 × 10⁴", "7.2 × 10⁶", "0.72 × 10⁶", "7.2 × 10⁵"],
    correctIndex: 3,
    explanation: "Scientific notation needs the first number at least 1 and less than 10. Moving the decimal point 5 places left in 720000 gives 7.2, so 7,20,000 = 7.2 × 10⁵. 72 × 10⁴ and 0.72 × 10⁶ equal the same value but are not in standard form, and 7.2 × 10⁶ is ten times too large.",
  },
  "c8-mathematics-ch02-t05": {
    stem: "Plan A adds ₹100 every day. Plan B starts at ₹1 and doubles every day. How much does the exponential plan hold after 10 steps?",
    options: ["₹20", "₹1000", "₹1024", "₹512"],
    correctIndex: 2,
    explanation: "Doubling ten times gives 2¹⁰ = ₹1024. Plan A adds the same ₹100 each day, so it is linear growth. ₹20 multiplies 2 by 10 instead of doubling, ₹1000 applies Plan A's additive logic (100 × 10), and ₹512 = 2⁹ is one doubling short.",
  },
  "c8-mathematics-ch03-t01": {
    stem: "A shepherd with no number names keeps one pebble for each goat that leaves. In the evening each returning goat is matched with one pebble, and 2 pebbles are left over. What does this tell the shepherd?",
    options: ["All the goats are back", "2 goats have not returned", "2 extra goats have joined the herd", "Pebbles cannot be used to count goats"],
    correctIndex: 1,
    explanation: "Matching each goat to exactly one pebble is a one-to-one mapping. A pebble with no goat to match means a goat is missing, so 2 left over means 2 goats have not returned. If extra goats had joined, goats would be left without pebbles instead.",
  },
  "c8-mathematics-ch03-t02": {
    stem: "Taking as many of the largest landmark numbers as possible, how is 1260 written in Roman numerals?",
    options: ["MCCXL", "MCCLX", "MCLXX", "MCCCX"],
    correctIndex: 1,
    explanation: "1260 = 1000 + 100 + 100 + 50 + 10, which is M, C, C, L and X: MCCLX. The other options stand for 1240, 1170 and 1310.",
  },

  // Class 8 Science (Exploring the Investigative World of Science)
  "c8-science-ch01-t01": {
    stem: "What turns everyday curiosity ('wonder') into a genuine scientific investigation?",
    options: [
      "Memorizing textbook answers without testing",
      "Asking testable questions, making careful observations, and checking evidence",
      "Accepting the first guess without verifying",
      "Avoiding experiments that might fail",
    ],
    correctIndex: 1,
    explanation: "Science progresses by turning curiosity into fair tests, careful measurement, and evidence-based reasoning.",
  },
  "c8-science-ch01-t02": {
    stem: "During a fair scientific experiment, why do we change only one variable at a time?",
    options: [
      "To make the experiment take longer",
      "So we know which specific factor caused the observed change",
      "Because equipment can only measure one thing per day",
      "To avoid recording measurements",
    ],
    correctIndex: 1,
    explanation: "Controlling other variables ensures that any measured effect can be confidently linked to the factor you tested.",
  },
  "c8-science-ch01-t03": {
    stem: "In the 'Puffing Puri' investigation, what physical change causes the flattened dough disc to puff up in hot oil?",
    options: [
      "Dough turns into solid metal",
      "Trapped moisture flashes into steam and expands rapidly inside the sealed dough layers",
      "Oil dissolves the flour completely",
      "Gravity pulls the top layer upward",
    ],
    correctIndex: 1,
    explanation: "Heat converts water inside the dough into steam, whose rapid expansion pushes the upper and lower layers apart.",
  },

  // Class 9 Mathematics (Number Systems)
  "c9-mathematics-ch01-t01": {
    stem: "Every integer is a rational number because any integer n can be written as:",
    options: ["n / 0", "n / 1", "√n", "1 / n"],
    correctIndex: 1,
    explanation: "A rational number is p/q with integers p, q and q ≠ 0; every integer n equals n/1.",
  },
  "c9-mathematics-ch01-t02": {
    stem: "To locate √2 accurately on the number line using a compass and straightedge, you construct a right triangle with legs of length:",
    options: ["1 unit and 2 units", "1 unit and 1 unit", "2 units and 2 units", "1 unit and 3 units"],
    correctIndex: 1,
    explanation: "By Pythagoras' theorem, legs of 1 and 1 give a hypotenuse of √(1² + 1²) = √2, which can be swung onto the number line.",
  },
  "c9-mathematics-ch01-t03": {
    stem: "What kind of decimal expansion does an irrational number always have?",
    options: [
      "Terminating",
      "Non-terminating and repeating (recurring)",
      "Non-terminating and non-repeating",
      "Always ending in 0",
    ],
    correctIndex: 2,
    explanation: "Rational numbers have either terminating or non-terminating recurring decimals; irrational numbers are always non-terminating, non-repeating.",
  },
  "c9-mathematics-ch01-t04": {
    stem: "To rationalise the denominator of 1 / (√5 − √3), you multiply numerator and denominator by:",
    options: ["√5 − √3", "√5 + √3", "√15", "5 − 3"],
    correctIndex: 1,
    explanation: "Multiplying by the conjugate (√5 + √3) uses (a − b)(a + b) = a² − b² to give 5 − 3 = 2 in the denominator.",
  },
  "c9-mathematics-ch01-t05": {
    stem: "Using laws of exponents for real numbers, what does (aᵐ)ⁿ simplify to (for a > 0)?",
    options: ["a^(m+n)", "a^(m×n)", "a^(m−n)", "a^(m÷n)"],
    correctIndex: 1,
    explanation: "Raising a power to another power multiplies the exponents: (aᵐ)ⁿ = a^(mn).",
  },

  // Class 9 Science (Matter in Our Surroundings)
  "c9-science-ch01-t01": {
    stem: "When a teaspoon of sugar dissolves in a full glass of water without overflowing, what does it prove about matter?",
    options: [
      "Matter is completely continuous with zero gaps",
      "Matter is made of tiny particles with empty spaces between them",
      "Sugar disappears completely into nothing",
      "Water molecules expand to double size",
    ],
    correctIndex: 1,
    explanation: "Sugar particles occupy the intermolecular spaces between water particles, proving matter is particulate.",
  },
  "c9-science-ch01-t02": {
    stem: "Why does the fragrance of hot sizzling food reach you across a room faster than cold food?",
    options: [
      "Cold food has no mass",
      "Higher temperature increases kinetic energy of particles, speeding up diffusion",
      "Cold air stops all molecular motion completely",
      "Hot food turns into helium gas",
    ],
    correctIndex: 1,
    explanation: "Diffusion accelerates as temperature rises because particles move faster with higher kinetic energy.",
  },
  "c9-science-ch01-t03": {
    stem: "Which state of matter has the weakest inter-particle attraction and the highest compressibility?",
    options: ["Solid", "Liquid", "Gas", "Crystalline lattice"],
    correctIndex: 2,
    explanation: "Gas particles are far apart with minimal attractive forces, allowing gases to be compressed easily into smaller volumes.",
  },
  "c9-science-ch01-t04": {
    stem: "Why does the temperature of melting ice remain steady at 0 °C until all the ice has melted, even while heated?",
    options: [
      "Thermometers stop working at 0 °C",
      "Heat energy is used as latent heat of fusion to overcome forces between particles",
      "Ice reflects all thermal energy away",
      "Water cannot absorb heat below 10 °C",
    ],
    correctIndex: 1,
    explanation: "Latent heat of fusion breaks inter-particle bonds during the phase change without raising kinetic energy (temperature).",
  },
  "c9-science-ch01-t05": {
    stem: "Dry ice (solid CO₂) turns directly into gas at atmospheric pressure without becoming liquid. This process is:",
    options: ["Condensation", "Sublimation", "Deposition", "Distillation"],
    correctIndex: 1,
    explanation: "Sublimation is the direct transition of a solid to a gas without passing through the liquid state.",
  },
  "c9-science-ch01-t06": {
    stem: "Which change will DECREASE the rate of evaporation of water from an open tray?",
    options: [
      "Increasing surface area",
      "Increasing wind speed",
      "Increasing humidity in the surrounding air",
      "Increasing temperature",
    ],
    correctIndex: 2,
    explanation: "Higher humidity means the air already holds more water vapour, slowing further evaporation.",
  },
  "c9-science-ch01-t07": {
    stem: "Why do we wear cotton clothes in summer and feel cool when sweat evaporates?",
    options: [
      "Cotton generates cold air chemically",
      "Evaporating sweat absorbs latent heat from our skin, cooling the body",
      "Sweat raises body temperature above 45 °C",
      "Cotton blocks all air circulation",
    ],
    correctIndex: 1,
    explanation: "High-energy liquid particles escape as vapour by absorbing latent heat of vaporisation from your skin, leaving it cooler.",
  },
};

const TOPIC_MCQS = [
  {
    keywords: ["photosynthesis", "chloroplast", "autotrophic", "nutrition in plants"],
    stem: "Which organelle inside plant cells captures sunlight to drive photosynthesis?",
    options: ["Mitochondria", "Chloroplast", "Ribosome", "Golgi apparatus"],
    correctIndex: 1,
    explanation: "Chloroplasts contain chlorophyll, which absorbs light energy to convert CO₂ and water into glucose and oxygen.",
  },
  {
    keywords: ["chlorophyll", "pigment", "stomata", "guard cell"],
    stem: "Why do leaves primarily appear green in healthy plants?",
    options: [
      "Chlorophyll absorbs green light completely",
      "Chlorophyll reflects green wavelengths while absorbing red and blue light",
      "Stomata release green gas during transpiration",
      "Xylem vessels carry green sap to the leaves",
    ],
    correctIndex: 1,
    explanation: "Chlorophyll absorbs red and blue wavelengths strongly for photosynthesis and reflects green light to our eyes.",
  },
  {
    keywords: ["bacteria", "microorganism", "microbe", "pathogen"],
    stem: "Which structure distinguishes bacterial (prokaryotic) cells from plant and animal (eukaryotic) cells?",
    options: [
      "Presence of a cell membrane",
      "Presence of ribosomes",
      "Absence of a membrane-bound nucleus",
      "Presence of cytoplasm",
    ],
    correctIndex: 2,
    explanation: "Bacteria are prokaryotes — their genetic material sits in a nucleoid region without a nuclear membrane.",
  },
  {
    keywords: ["acid", "base", "ph", "neutralisation", "litmus"],
    stem: "A solution turns red litmus paper blue and has a pH greater than 7. What does this tell you?",
    options: ["It is strongly acidic", "It is basic (alkaline)", "It is pure neutral water", "It contains excess H⁺ ions"],
    correctIndex: 1,
    explanation: "Bases turn red litmus blue and have pH values above 7 (excess OH⁻ ions).",
  },
  {
    keywords: ["electricity", "ohm", "resistance", "current", "potential difference", "circuit"],
    stem: "At constant temperature, if the potential difference across a metallic resistor doubles, what happens to the current?",
    options: ["It becomes half", "It stays the same", "It doubles", "It becomes four times"],
    correctIndex: 2,
    explanation: "By Ohm's Law (V = IR), current I is directly proportional to voltage V when resistance R is constant.",
  },
  {
    keywords: ["magnetic", "electromagnet", "fleming", "solenoid", "motor"],
    stem: "How do the magnetic field lines inside a current-carrying long straight solenoid behave?",
    options: [
      "They converge to zero at the center",
      "They are parallel straight lines, indicating a uniform magnetic field",
      "They form concentric circles around the ends only",
      "They reverse direction at every coil turn",
    ],
    correctIndex: 1,
    explanation: "Inside a solenoid, field lines are parallel and equally spaced, meaning the magnetic field is uniform throughout.",
  },
  {
    keywords: ["light", "reflection", "refraction", "mirror", "lens", "focal"],
    stem: "When a light ray travels from air into glass (optically denser medium) obliquely, how does it bend?",
    options: ["Away from the normal", "Towards the normal", "It reflects 180° backwards", "It passes straight without deviation"],
    correctIndex: 1,
    explanation: "Entering a denser medium slows light down, bending the ray towards the normal.",
  },
  {
    keywords: ["human eye", "myopia", "hypermetropia", "dispersion", "prism"],
    stem: "Which lens is prescribed to correct myopia (nearsightedness)?",
    options: ["Convex (converging) lens", "Concave (diverging) lens", "Cylindrical lens only", "Plane glass plate"],
    correctIndex: 1,
    explanation: "In myopia, distant objects focus in front of the retina; a concave lens diverges light so it focuses cleanly on the retina.",
  },
  {
    keywords: ["life process", "respiration", "heart", "nephron", "digestion", "circulation"],
    stem: "Which chambers of the human heart pump blood out into the systemic and pulmonary arteries?",
    options: ["Left and right atria", "Left and right ventricles", "Right atrium and vena cava", "Pulmonary veins only"],
    correctIndex: 1,
    explanation: "Atria receive blood, while thick-walled ventricles pump blood out — right to the lungs, left to the whole body.",
  },
  {
    keywords: ["heredity", "mendel", "gene", "chromosome", "dna", "evolution"],
    stem: "In Mendel's monohybrid cross between tall (TT) and short (tt) pea plants, what is the F₁ generation phenotype?",
    options: ["All short plants", "Half tall, half short", "All tall plants (Tt)", "Medium-height blended plants"],
    correctIndex: 2,
    explanation: "Because tall (T) is dominant over short (t), all F₁ heterozygous (Tt) offspring express the tall trait.",
  },
  {
    keywords: ["triangle", "similarity", "congruence", "pythagoras", "bpt", "thales"],
    stem: "If a line is drawn parallel to one side of a triangle intersecting the other two sides, it divides them:",
    options: [
      "Into unequal random segments",
      "In the same ratio (Basic Proportionality Theorem)",
      "Always at their midpoints only",
      "Perpendicular to the base",
    ],
    correctIndex: 1,
    explanation: "Thales' / Basic Proportionality Theorem states that a line parallel to one side divides the other two sides in equal ratio.",
  },
  {
    keywords: ["trigonometry", "sin", "cos", "tan", "angle", "elevation"],
    stem: "For any acute angle θ, what does sin²θ + cos²θ always equal?",
    options: ["0", "1", "tan θ", "2"],
    correctIndex: 1,
    explanation: "sin²θ + cos²θ = 1 is the fundamental Pythagorean trigonometric identity.",
  },
  {
    keywords: ["quadratic", "polynomial", "discriminant", "roots", "zeroes"],
    stem: "When the discriminant (b² − 4ac) of a quadratic equation is zero, what is true about its roots?",
    options: ["Two distinct real roots", "Two equal real roots", "No real roots", "One root is always zero"],
    correctIndex: 1,
    explanation: "When b² − 4ac = 0, the quadratic formula collapses to −b / (2a), giving two equal real roots.",
  },
  {
    keywords: ["nationalism", "gandhi", "federalism", "democracy", "constitution", "french revolution"],
    stem: "What is the core principle of federalism in governance?",
    options: [
      "All power sits exclusively with one central authority",
      "Power is constitutionally divided between a central authority and constituent units",
      "Only local municipalities pass national laws",
      "Judges are appointed by direct public referendum",
    ],
    correctIndex: 1,
    explanation: "Federalism divides legislative and administrative powers between national and regional/state governments.",
  },
  {
    keywords: ["force", "pressure", "friction", "motion", "inertia", "newton", "gravitation"],
    stem: "According to Newton's First Law, an object resists any change in its state of rest or uniform motion because of:",
    options: ["Friction", "Inertia", "Gravity", "Momentum loss"],
    correctIndex: 1,
    explanation: "Inertia is the natural tendency of an object to keep doing what it is already doing unless acted upon by a net external force.",
  },
  {
    keywords: ["sound", "wave", "frequency", "decibel", "echo"],
    stem: "Which property of a sound wave determines how high or low its pitch sounds to the human ear?",
    options: ["Amplitude", "Frequency", "Speed in air", "Wavelength color"],
    correctIndex: 1,
    explanation: "Higher frequency means more vibrations per second, producing a higher-pitched sound; amplitude determines loudness.",
  },
  {
    keywords: ["atom", "molecule", "mole", "atomic", "electron", "proton"],
    stem: "Which subatomic particle carries a negative charge and orbits outside the atomic nucleus?",
    options: ["Proton", "Neutron", "Electron", "Positron"],
    correctIndex: 2,
    explanation: "Electrons carry a −1 charge in shells around the positively charged nucleus of protons and neutrons.",
  },
];

  export function getCheckpointMcq({ videoId = "", title = "", section = "", module = "" } = {}) {
    const idKey = String(videoId || "").trim();
    if (idKey && EXACT_LESSON_MCQS[idKey]) {
      return {
        ...EXACT_LESSON_MCQS[idKey],
        topicLabel: title || section || module || "Concept Check",
      };
    }

    const haystack = `${title} ${section} ${module}`.toLowerCase();
    for (const item of TOPIC_MCQS) {
      if (item.keywords.some((kw) => haystack.includes(kw.toLowerCase()))) {
        return {
          ...item,
          topicLabel: title || section || module || "Concept Check",
        };
      }
    }

    const cleanTopic = (title || section || module || "this concept").trim();
    const cleanSubject = (module || section || "this chapter").trim();

    return {
      topicLabel: cleanTopic,
      stem: `Which approach best demonstrates mastery of "${cleanTopic}" from ${cleanSubject}?`,
      options: [
        `Memorizing isolated definitions without linking them to ${cleanSubject} principles`,
        `Connecting the core mechanism of ${cleanTopic} to why each step works in practice`,
        "Skipping foundational examples and jumping straight to unrelated formulas",
        "Assuming exceptions never depend on underlying conditions",
      ],
      correctIndex: 1,
      explanation: `True mastery of ${cleanTopic} comes from understanding the core principle and how it applies step-by-step in ${cleanSubject}.`,
    };
  }
