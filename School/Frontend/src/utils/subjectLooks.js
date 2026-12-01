// One look per subject, shared by every signed-in page: [name pattern, colour tone, icon, illustration].
import {
  FaBookOpen, FaEarthAsia, FaFlask, FaGraduationCap, FaLanguage, FaLaptopCode, FaScroll, FaSquareRootVariable,
} from "react-icons/fa6";

// Social Science sits before Science.
const LOOKS = [
  [/math/i, "blue", FaSquareRootVariable, "mathematics"],
  [/social/i, "amber", FaEarthAsia],
  [/science/i, "green", FaFlask, "science"],
  [/english/i, "violet", FaBookOpen, "english"],
  [/hindi/i, "rose", FaLanguage],
  [/sanskrit/i, "rose", FaScroll],
  [/information|computer|\bit\b/i, "cyan", FaLaptopCode],
];

export const lookFor = (name) => LOOKS.find(([re]) => re.test(name)) || [null, "blue", FaGraduationCap];
