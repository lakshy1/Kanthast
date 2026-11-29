// Topic-matched End-of-Lecture Concept Check MCQs for Kanthast Professional (NEET-PG / INI-CET / USMLE)
// Covers Biochemistry, Immunology, Pharmacology, Microbiology, Neuroanatomy chapters + clinical vignettes

const MEDICAL_TOPIC_MCQS = [
  // Anatomy / MSK / Neuroanatomy
  {
    keywords: ["shoulder", "abduction", "supraspinatus", "deltoid", "rotator cuff", "serratus"],
    stem: "Which muscle initiates the first 0°–15° of shoulder abduction before the deltoid takes over?",
    options: ["Teres minor", "Supraspinatus", "Subscapularis", "Serratus anterior"],
    correctIndex: 1,
    explanation: "Supraspinatus (suprascapular nerve, C5–C6) initiates 0°–15°; deltoid takes 15°–90°; trapezius & serratus anterior rotate the scapula >90°.",
  },
  {
    keywords: ["brachial plexus", "erb", "klumpke", "radial", "ulnar", "median", "axillary"],
    stem: "Injury to the upper trunk of the brachial plexus (C5–C6) classically produces which clinical sign?",
    options: [
      "Claw hand deformity",
      "Waiter's tip posture (Erb-Duchenne palsy)",
      "Ape hand with isolated thenar atrophy",
      "Isolated loss of finger abduction",
    ],
    correctIndex: 1,
    explanation: "C5–C6 upper trunk damage impairs suprascapular, musculocutaneous, and axillary nerves, causing an adducted, internally rotated arm.",
  },
  {
    keywords: ["cranial", "oculomotor", "trochlear", "abducens", "facial", "trigeminal", "vagus", "neuroanatomy"],
    stem: "A lesion affecting the oculomotor nerve (CN III) classically causes the affected eye to rest in which position?",
    options: [
      "Up and in",
      "Down and out with ptosis and mydriasis",
      "Adducted medially with diplopia on lateral gaze",
      "Fixed in midline with normal pupil constriction",
    ],
    correctIndex: 1,
    explanation: "Unopposed lateral rectus (CN VI) and superior oblique (CN IV) pull the eye 'down and out', alongside levator ptosis and parasympathetic mydriasis.",
  },
  // Biochemistry Chapters
  {
    keywords: ["vitamin", "thiamine", "b1", "b12", "folate", "scurvy", "niacin", "biotin"],
    stem: "Thiamine (Vitamin B₁) serves as an essential cofactor for which set of enzymes?",
    options: [
      "Pyruvate dehydrogenase, α-ketoglutarate dehydrogenase, and transketolase",
      "Carboxylases (pyruvate carboxylase, ACC)",
      "Gamma-glutamyl carboxylase for clotting factors",
      "Prolyl and lysyl hydroxylases in collagen synthesis",
    ],
    correctIndex: 0,
    explanation: "Thiamine pyrophosphate (TPP) is a cofactor for pyruvate DH, α-KG DH, branched-chain ketoacid DH, and transketolase (HMP shunt).",
  },
  {
    keywords: ["glycolysis", "krebs", "tca", "biochemical pathway", "hmp", "gluconeogenesis", "urea cycle"],
    stem: "Which enzyme catalyzes the key committed, rate-limiting step of glycolysis?",
    options: ["Hexokinase", "Phosphofructokinase-1 (PFK-1)", "Pyruvate dehydrogenase", "Aldolase"],
    correctIndex: 1,
    explanation: "PFK-1 converts fructose-6-phosphate to fructose-1,6-bisphosphate, tightly regulated by ATP, citrate, and F-2,6-BP.",
  },
  {
    keywords: ["lysosomal", "tay-sachs", "gaucher", "niemann-pick", "fabry", "hunter", "hurler"],
    stem: "Which lysosomal storage disease presents with hepatosplenomegaly, aseptic bone necrosis, and crumpled tissue-paper macrophages?",
    options: ["Tay-Sachs disease", "Gaucher disease (glucocerebrosidase deficiency)", "Fabry disease", "Krabbe disease"],
    correctIndex: 1,
    explanation: "Gaucher disease is caused by β-glucocerebrosidase deficiency, accumulating glucocerebroside inside lipid-laden macrophages.",
  },
  {
    keywords: ["glycogen", "von gierke", "pompe", "cori", "mcardle"],
    stem: "Severe fasting hypoglycemia, lactic acidosis, hyperuricemia, and hepatomegaly in infancy point to which glycogen storage disease?",
    options: ["Pompe disease (Type II)", "Von Gierke disease (Type I — glucose-6-phosphatase)", "McArdle disease (Type V)", "Cori disease (Type III)"],
    correctIndex: 1,
    explanation: "Without glucose-6-phosphatase in Von Gierke disease, the liver cannot release free glucose into blood from glycogenolysis or gluconeogenesis.",
  },
  {
    keywords: ["collagen", "ehlers-danlos", "marfan", "osteogenesis imperfecta", "menkes"],
    stem: "Blue sclerae, recurrent fractures with minimal trauma, and hearing loss characterize a defect in Type I collagen synthesis known as:",
    options: ["Marfan syndrome", "Osteogenesis imperfecta", "Alport syndrome", "Ehlers-Danlos vascular type"],
    correctIndex: 1,
    explanation: "COL1A1/COL1A2 mutations impair Type I collagen triple-helix assembly, yielding brittle bones and translucent blue sclerae.",
  },
  {
    keywords: ["dna repair", "xeroderma", "lynch", "ataxia telangiectasia", "mismatch"],
    stem: "Xeroderma pigmentosum results from a defect in which DNA repair mechanism?",
    options: [
      "Base excision repair",
      "Nucleotide excision repair (UV pyrimidine dimers)",
      "DNA mismatch repair",
      "Non-homologous end joining",
    ],
    correctIndex: 1,
    explanation: "Defective nucleotide excision repair prevents removal of UV-induced thymine dimers, causing severe photosensitivity and early skin cancers.",
  },
  {
    keywords: ["heme", "porphyria", "lead poisoning", "sideroblastic"],
    stem: "Acute intermittent porphyria (neurovisceral attacks without photosensitivity) is caused by deficiency of which enzyme?",
    options: [
      "Ferrochelatase",
      "Porphobilinogen deaminase (hydroxymethylbilane synthase)",
      "Uroporphyrinogen decarboxylase",
      "ALA dehydratase only",
    ],
    correctIndex: 1,
    explanation: "Porphobilinogen deaminase deficiency elevates ALA and PBG (precipitated by CYP450 inducers) causing abdominal pain and neuropathy.",
  },
  {
    keywords: ["coagulation", "platelet", "hemophilia", "vwd", "bernard-soulier", "glanzmann"],
    stem: "Deficiency of GPIIb/IIIa integrins on platelets (Glanzmann thrombasthenia) specifically impairs:",
    options: [
      "Platelet adhesion to subendothelial vWF",
      "Platelet aggregation via fibrinogen cross-linking",
      "Factor VIII stabilization in plasma",
      "Fibrinogen cleavage by thrombin",
    ],
    correctIndex: 1,
    explanation: "GPIb mediates adhesion to vWF; GPIIb/IIIa binds fibrinogen to cross-link activated platelets during aggregation.",
  },
  {
    keywords: ["lipid", "dyslipidemia", "ldl", "hdl", "chylomicron", "familial hypercholesterolemia"],
    stem: "Familial hypercholesterolemia (Type IIa dyslipidemia) is caused by absent or defective:",
    options: ["Lipoprotein lipase", "LDL receptors", "ApoE", "MTP (microsomal triglyceride transfer protein)"],
    correctIndex: 1,
    explanation: "Loss of functional LDL receptors prevents hepatic LDL clearance, raising serum cholesterol and causing tendon xanthomas and premature CAD.",
  },
  {
    keywords: ["mitochondrial", "leber", "melas", "merrf", "peroxisome", "zellweger"],
    stem: "Why do mitochondrial myopathies such as MELAS or Leber hereditary optic neuropathy show exclusive maternal transmission?",
    options: [
      "Mitochondrial DNA is located on the X chromosome",
      "Embryos inherit cytoplasmic mitochondria exclusively from the oocyte (ovum)",
      "Sperm mitochondrial DNA suppresses paternal alleles",
      "Peroxisomes degrade paternal chromosomes",
    ],
    correctIndex: 1,
    explanation: "Oocytes contribute cytoplasm and mitochondria to the zygote, so affected mothers pass mitochondrial mutations to all offspring.",
  },
  // Immunology Chapters
  {
    keywords: ["immunoglobulin", "antibody", "iga", "ige", "igg", "igm"],
    stem: "Which immunoglobulin crosses the placenta to provide passive immunity to the newborn?",
    options: ["IgA", "IgM", "IgG", "IgE"],
    correctIndex: 2,
    explanation: "IgG (via placental FcRn receptors) is the only maternal immunoglobulin transported across the placenta.",
  },
  {
    keywords: ["complement", "mac", "c3b", "opsonization", "c5b-9"],
    stem: "Recurrent Neisseria bacteremia/meningitis should immediately raise suspicion for a deficiency in which complement components?",
    options: [
      "C1 esterase inhibitor",
      "Late complement membrane attack complex (C5–C9)",
      "Decay-accelerating factor (DAF / CD55)",
      "Mannose-binding lectin only",
    ],
    correctIndex: 1,
    explanation: "Neisseria species rely on C5b–C9 membrane attack complex (MAC) lysis for clearance.",
  },
  {
    keywords: ["b cell", "t cell", "cd4", "cd8", "mhc", "cytokine", "interleukin"],
    stem: "CD4⁺ helper T cells recognize antigenic peptides presented on which MHC molecule?",
    options: ["MHC Class I", "MHC Class II (on professional APCs)", "CD1d only", "Complement receptor CR2"],
    correctIndex: 1,
    explanation: "Remember the rule of 8: CD4 × MHC II = 8 (professional APCs: dendritic cells, macrophages, B cells); CD8 × MHC I = 8.",
  },
  {
    keywords: ["hypersensitivity", "type i", "type ii", "type iii", "type iv", "anaphylaxis", "arthus"],
    stem: "Contact dermatitis after poison ivy exposure and a positive PPD tuberculin skin test exemplify which hypersensitivity type?",
    options: [
      "Type I (IgE-mediated)",
      "Type II (antibody-mediated cytotoxic)",
      "Type III (immune complex)",
      "Type IV (T-cell mediated delayed hypersensitivity)",
    ],
    correctIndex: 3,
    explanation: "Type IV hypersensitivity is cell-mediated (CD4⁺ Th1 / CD8⁺ CTLs) with zero antibody involvement, peaking at 48–72 hours.",
  },
  {
    keywords: ["immunodeficiency", "scid", "bruton", "digeorge", "wiskott", "cgd", "transplant"],
    stem: "Failure of the 3rd and 4th pharyngeal pouches resulting in absent thymic shadow, hypocalcemic tetany, and conotruncal cardiac defects is:",
    options: [
      "Bruton X-linked agammaglobulinemia",
      "DiGeorge syndrome (22q11.2 deletion)",
      "Chronic granulomatous disease",
      "Hyper-IgM syndrome",
    ],
    correctIndex: 1,
    explanation: "22q11.2 deletion impairs 3rd/4th pouch development → absent thymus (T-cell deficiency) and absent parathyroids (hypocalcemia).",
  },
  // Pharmacology Chapters
  {
    keywords: ["diabetes", "metformin", "sulfonylurea", "glp-1", "sglt2", "insulin"],
    stem: "Which antihyperglycemic agent class lowers blood glucose by inhibiting proximal tubular glucose reabsorption, promoting glucosuria?",
    options: ["Sulfonylureas", "SGLT2 inhibitors (e.g., empagliflozin)", "Thiazolidinediones", "DPP-4 inhibitors"],
    correctIndex: 1,
    explanation: "SGLT2 inhibitors block sodium-glucose cotransporter 2 in the PCT, reducing renal glucose reabsorption and lowering CV/renal risk.",
  },
  {
    keywords: ["antiarrhythmic", "amiodarone", "lidocaine", "flecainide", "adenosine", "class i", "class iii"],
    stem: "Which intravenous agent is first-line to abruptly terminate AV nodal reentrant supraventricular tachycardia (SVT)?",
    options: ["Lidocaine", "Adenosine", "Flecainide", "Sotalol"],
    correctIndex: 1,
    explanation: "Adenosine hyperpolarizes AV nodal cells via Gi-coupled K⁺ efflux and Ca²⁺ inhibition (very short ~10s half-life).",
  },
  {
    keywords: ["cardiac", "cardiovascular", "ace inhibitor", "beta blocker", "digoxin", "nitrate", "hypertension"],
    stem: "Why can ACE inhibitors cause a persistent dry cough and angioedema?",
    options: [
      "Increased aldosterone secretion",
      "Accumulation of bradykinin normally degraded by ACE",
      "Direct β₁ receptor blockade in bronchi",
      "Hypokalemia-induced bronchospasm",
    ],
    correctIndex: 1,
    explanation: "ACE normally breaks down bradykinin; inhibiting ACE elevates bradykinin (dry cough, angioedema) — switching to an ARB avoids this.",
  },
  {
    keywords: ["autonomic", "sympathetic", "parasympathetic", "cholinomimetic", "anticholinergic", "atropine", "muscarinic", "adrenergic"],
    stem: "Which receptor subtype mediates bronchodilation in airway smooth muscle?",
    options: ["α₁-adrenergic", "β₁-adrenergic", "β₂-adrenergic", "M₃-muscarinic"],
    correctIndex: 2,
    explanation: "β₂ stimulation increases cAMP via Gs protein, relaxing bronchial smooth muscle (e.g., salbutamol/albuterol).",
  },
  {
    keywords: ["renal drug", "furosemide", "thiazide", "spironolactone", "acetazolamide", "mannitol", "diuretic"],
    stem: "Loop diuretics like furosemide inhibit which ion transporter?",
    options: [
      "Na⁺/Cl⁻ cotransporter in the DCT",
      "Na⁺/K⁺/2Cl⁻ cotransporter (NKCC2) in the thick ascending limb",
      "ENaC channels in the collecting duct",
      "Carbonic anhydrase in the PCT",
    ],
    correctIndex: 1,
    explanation: "Loop diuretics inhibit NKCC2 in the thick ascending limb, abolishing the lumen-positive potential and promoting Ca²⁺/Mg²⁺ excretion.",
  },
  {
    keywords: ["antiepileptic", "valproate", "phenytoin", "carbamazepine", "ethosuximide", "seizure"],
    stem: "What is the drug of choice specifically for absence seizures (3 Hz spike-and-wave on EEG)?",
    options: ["Phenytoin", "Ethosuximide (T-type Ca²⁺ channel blocker)", "Carbamazepine", "Gabapentin"],
    correctIndex: 1,
    explanation: "Ethosuximide blocks thalamic T-type Ca²⁺ channels; phenytoin and carbamazepine can actually worsen absence seizures.",
  },
  {
    keywords: ["antibiotic", "penicillin", "vancomycin", "aminoglycoside", "beta-lactam", "macrolide", "antifungal", "antiviral"],
    stem: "What is the primary mechanism of bactericidal action for β-lactam antibiotics?",
    options: [
      "Binding the 30S ribosomal subunit",
      "Inhibiting penicillin-binding proteins (transpeptidases) to block peptidoglycan cross-linking",
      "Inhibiting bacterial DNA gyrase",
      "Disrupting fungal ergosterol synthesis",
    ],
    correctIndex: 1,
    explanation: "β-lactams irreversibly bind PBPs (transpeptidases), halting cell wall peptidoglycan cross-linking and causing osmotic lysis.",
  },
  // Physiology / Pathology / Microbiology
  {
    keywords: ["cardiac cycle", "murmur", "heart sound", "s1", "s2", "s3", "s4", "valve"],
    stem: "During the cardiac cycle, what produces the second heart sound (S₂)?",
    options: [
      "Closure of the mitral and tricuspid valves",
      "Closure of the aortic and pulmonic semilunar valves",
      "Rapid passive ventricular filling in early diastole",
      "Atrial contraction against a stiff ventricle",
    ],
    correctIndex: 1,
    explanation: "S₁ marks AV valve closure at systole onset; S₂ marks semilunar (aortic & pulmonic) valve closure at the start of diastole.",
  },
  {
    keywords: ["ecg", "arrhythmia", "qrs", "st segment", "qt interval", "atrial fibrillation"],
    stem: "On a standard ECG, what electrical event does the QRS complex represent?",
    options: [
      "Atrial depolarization",
      "Ventricular depolarization",
      "Ventricular repolarization",
      "AV nodal delay only",
    ],
    correctIndex: 1,
    explanation: "P wave = atrial depolarization, QRS = ventricular depolarization, T wave = ventricular repolarization.",
  },
  {
    keywords: ["nephron", "renal", "glomerul", "loop of henle", "aldosterone", "adh", "gfr"],
    stem: "Which nephron segment reabsorbs the majority (~65%) of filtered water, sodium, and glucose?",
    options: [
      "Proximal convoluted tubule (PCT)",
      "Thin descending limb of Loop of Henle",
      "Distal convoluted tubule (DCT)",
      "Medullary collecting duct",
    ],
    correctIndex: 0,
    explanation: "The PCT is the workhorse of bulk isosmotic reabsorption (~65% Na⁺/H₂O, 100% glucose and amino acids).",
  },
  {
    keywords: ["apoptosis", "necrosis", "inflammation", "neoplasia", "granuloma"],
    stem: "Which microscopic hallmark specifically characterizes apoptosis rather than coagulative necrosis?",
    options: [
      "Intense neutrophilic inflammatory infiltrate",
      "Cell swelling and plasma membrane rupture",
      "Cell shrinkage, chromatin condensation, and apoptotic body formation without inflammation",
      "Loss of nuclear staining with preserved ghost cell outlines only in ischemia",
    ],
    correctIndex: 2,
    explanation: "Apoptosis is ATP-dependent caspase-mediated programmed cell death with intact membrane budding and zero surrounding inflammation.",
  },
  {
    keywords: ["gram positive", "gram negative", "gram indeterminate", "staph", "strep", "virus", "fungi", "parasite", "microbiology", "exotoxin"],
    stem: "Which virulence factor is uniquely found in the outer membrane of Gram-negative bacteria?",
    options: [
      "Teichoic acid",
      "Lipopolysaccharide (LPS / endotoxin)",
      "Thick multilayered peptidoglycan only",
      "Ergosterol",
    ],
    correctIndex: 1,
    explanation: "Lipid A in outer-membrane LPS triggers TLR4-mediated cytokine release and septic shock in Gram-negative infections.",
  },
];

  export function getCheckpointMcq({ videoId = "", title = "", section = "", module = "" } = {}) {
    const haystack = `${videoId} ${title} ${section} ${module}`.toLowerCase();

    for (const item of MEDICAL_TOPIC_MCQS) {
      if (item.keywords.some((kw) => haystack.includes(kw.toLowerCase()))) {
        return {
          ...item,
          topicLabel: title || section || module || "Clinical Concept Check",
        };
      }
    }

    const cleanTopic = (title || section || module || "this clinical topic").trim();
    const cleanSubject = (module || section || "this module").trim();

    return {
      topicLabel: cleanTopic,
      stem: `When applying "${cleanTopic}" (${cleanSubject}) in clinical vignette questions, what yields the highest diagnostic accuracy?`,
      options: [
        "Relying on a single isolated buzzword without checking pathophysiology",
        `Correlating the core mechanism of ${cleanTopic} with presenting clinical signs`,
        "Choosing the rarest differential diagnosis before ruling out common etiologies",
        "Ignoring anatomical or physiological localization cues",
      ],
      correctIndex: 1,
      explanation: `Linking the core pathophysiology of ${cleanTopic} to bedside findings in ${cleanSubject} prevents distractor traps on NEET-PG and USMLE.`,
    };
  }
