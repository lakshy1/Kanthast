// One quote and a short note for each day, shown on the dashboard. The list repeats once it ends.
// Add entries only with a source that can be checked.
export const DAILY_QUOTES = [
  {
    quote: "Chance favours only the prepared mind.",
    author: "Louis Pasteur", source: "Lecture at Lille, 1854",
    title: "Luck likes preparation",
    note: [
      "Pasteur was talking about discovery. Many people can see the same thing happen, but only someone who has studied the subject notices that it matters.",
      "Exams work in a similar way. A question looks new until you recognise the idea inside it, and you recognise it because you met it before.",
    ],
    action: "Before your next lesson, write down one thing you already know about its topic.",
  },
  {
    quote: "The first principle is that you must not fool yourself, and you are the easiest person to fool.",
    author: "Richard Feynman", source: "Caltech commencement address, 1974",
    title: "Check what you really know",
    note: [
      "Reading a solution and nodding feels like understanding. It is easy to mistake something familiar for something you can do on your own.",
      "The test is simple: close the book and explain it. The place where you get stuck is the place to study next.",
    ],
    action: "Pick one idea from today and explain it aloud without looking.",
  },
  {
    quote: "A journey of a thousand miles begins with a single step.",
    author: "Laozi", source: "Tao Te Ching, chapter 64",
    title: "Start small",
    note: [
      "A full syllabus looks enormous when you see it all at once. Nobody studies it all at once.",
      "One lesson is a step you can finish today. Tomorrow you begin from a better place.",
    ],
    action: "Finish just one lesson, even a short one.",
  },
  {
    quote: "Where the mind is without fear and the head is held high.",
    author: "Rabindranath Tagore", source: "Gitanjali, 35",
    title: "Ask without fear",
    note: [
      "Tagore opens his poem by imagining a place where people think freely and without fear.",
      "A classroom can be a small version of that place. A question you are shy to ask is often one that others are wondering about too.",
    ],
    action: "Ask one doubt today, to your class or to Ask AI.",
  },
  {
    quote: "The only way to learn mathematics is to do mathematics.",
    author: "Paul Halmos", source: "A Hilbert Space Problem Book",
    title: "Pick up the pencil",
    note: [
      "Watching someone solve a problem shows you the path. Walking it yourself is what makes it yours.",
      "Mistakes along the way are useful. Each one shows exactly which step needs another look.",
    ],
    action: "Solve one problem before you look at its answer.",
  },
  {
    quote: "If I have seen further, it is by standing on the shoulders of giants.",
    author: "Isaac Newton", source: "Letter to Robert Hooke, 1675",
    title: "Learn from others",
    note: [
      "Even Newton described his work as building on what others had found before him.",
      "Using a teacher, a classmate's answer or a good diagram is part of learning. What matters is that you then understand it yourself.",
    ],
    action: "Read a classmate's doubt and try to answer it.",
  },
  {
    quote: "Learning without thought is labour lost; thought without learning is perilous.",
    author: "Confucius", source: "Analects 2.15, translated by James Legge",
    title: "Read, then think",
    note: [
      "Copying notes without thinking about them takes effort and leaves little behind.",
      "Guessing without studying is risky too. Do both: take in an idea, then question it.",
    ],
    action: "After a lesson, write one question that begins with “why”.",
  },
  {
    quote: "While we teach, we learn.",
    author: "Seneca", source: "Letters to Lucilius, 7",
    title: "Teach it to a friend",
    note: [
      "To explain something, you have to put its parts in order. Gaps you had not noticed show up at once.",
      "Your listener can be a friend, someone at home, or an empty chair.",
    ],
    action: "Teach one idea to someone in two minutes.",
  },
  {
    quote: "I have no special talents. I am only passionately curious.",
    author: "Albert Einstein", source: "Letter to Carl Seelig, 1952",
    title: "Stay curious",
    note: [
      "Curiosity is something you can practise. It starts with noticing what puzzles you and not letting it pass.",
      "A topic often becomes interesting after you find one question about it that you truly want answered.",
    ],
    action: "Notice one thing around you today and ask how it works.",
  },
  {
    quote: "You have a right to your work, but never to its fruits.",
    author: "Bhagavad Gita", source: "Chapter 2, verse 47",
    title: "Focus on the effort",
    note: [
      "Marks matter, but you cannot control them while you study. You can control the next twenty minutes.",
      "Putting your attention on the work itself makes worry quieter and the work better.",
    ],
    action: "Study for twenty minutes without thinking about the score.",
  },
  {
    quote: "Arise, awake, and stop not till the goal is reached.",
    author: "Swami Vivekananda", source: "His rendering of a line from the Katha Upanishad",
    title: "Keep going",
    note: [
      "Big goals are rarely reached in one burst. They are reached by returning to the work after a bad day.",
      "Missing a day is normal. Starting again is the part that counts.",
    ],
    action: "Return to one topic you left unfinished.",
  },
  {
    quote: "Genius is one per cent inspiration and ninety-nine per cent perspiration.",
    author: "Thomas Edison", source: "Widely reported saying",
    title: "Effort adds up",
    note: [
      "A clever idea helps, but most of any achievement is patient, repeated work.",
      "That is good news: effort is available to everyone, every day.",
    ],
    action: "Practise one type of question five times.",
  },
  {
    quote: "Nothing great was ever achieved without enthusiasm.",
    author: "Ralph Waldo Emerson", source: "“Circles”, 1841",
    title: "Bring some energy",
    note: [
      "Interest makes hard work lighter. You do not have to love every chapter to find something in it worth your attention.",
      "Begin with the part that appeals to you and let it carry you into the rest.",
    ],
    action: "Start today with the subject you enjoy most.",
  },
  {
    quote: "Practice is the best of all instructors.",
    author: "Publilius Syrus", source: "Sententiae",
    title: "Practise a little, often",
    note: [
      "Short practice on several days usually stays in memory better than one long session before a test.",
      "Flashcards and quick quizzes are easy ways to come back to an idea.",
    ],
    action: "Do one quick quiz in Practice Studio.",
  },
];

/** Whole days since 1 January 1970, counted by the student's own calendar. */
export const dayNumber = (date = new Date()) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);

export const quoteFor = (day) => DAILY_QUOTES[((day % DAILY_QUOTES.length) + DAILY_QUOTES.length) % DAILY_QUOTES.length];
