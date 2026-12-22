export const LISTENING_TESTS = {
  L_CAM12_T1: {
    id: "L_CAM12_T1",
    title: "Family Excursion & Island Conservation Briefing (Cam 12 Style • P1 & P4)",
    transcript: [
      { speaker: "Agent", text: "Good morning, Cambria Tours. How can I help plan your family excursion?", tag: "normal" },
      { speaker: "Caller", text: "Hi! We'd like to book the coastal steam-train package. Could you put it under the surname Henderson — that's H-E-N-D-E-R-S-O-N?", tag: "evidence", qRef: "LQ1" },
      { speaker: "Agent", text: "Henderson, got it. Now, our standard adult weekend fare is thirty-four pounds per person.", tag: "distractor", qRef: "LQ2" },
      { speaker: "Caller", text: "Oh, we're travelling on a Wednesday morning, actually — does the midweek rate apply?", tag: "normal" },
      { speaker: "Agent", text: "Yes, indeed! Midweek bookings drop to twenty-seven pounds each, including ferry transfer.", tag: "evidence", qRef: "LQ2" },
      { speaker: "Caller", text: "Brilliant. And does the dolphin-watching boat leave from the North Pier as advertised in last year's leaflet?", tag: "distractor", qRef: "LQ3" },
      { speaker: "Agent", text: "The North Pier is closed for harbour dredging this month, so all vessels now board from the Lighthouse Jetty.", tag: "evidence", qRef: "LQ3" },
      { speaker: "Caller", text: "Good to know. Anything special the children must bring for the sea-cave walk?", tag: "normal" },
      { speaker: "Agent", text: "We provide helmets and torches free of charge, so just make sure everyone wears waterproof boots.", tag: "evidence", qRef: "LQ4" }
    ],
    questions: [
      {
        id: "LQ1",
        qType: "Part 1 Spelling",
        type: "input",
        prompt: "1. Booking surname (ONE WORD): ________",
        answer: "Henderson",
        accepted: ["henderson"],
        explanation: {
          uz: "SPELLING ANIQLIGI: Spiker H-E-N-D-E-R-S-O-N deb harflab aytdi. Bitta harf xato bo'lsa ham 0 ball.",
          en: "SPELLING PRECISION: Dictated letter by letter: H-E-N-D-E-R-S-O-N."
        }
      },
      {
        id: "LQ2",
        qType: "Part 1 Numbers",
        type: "input",
        prompt: "2. Midweek ticket price per adult: £________ (NUMBER ONLY)",
        answer: "27",
        accepted: ["27", "twenty-seven", "twenty seven"],
        explanation: {
          uz: "DISTRACTOR TUZOG'I: £34 dam olish kuni narxi edi; chorshanba (midweek) bo'lgani uchun £27 tasdiqlandi.",
          en: "DISTRACTOR TRAP: £34 was weekend pricing; Wednesday midweek fare dropped to £27."
        }
      },
      {
        id: "LQ3",
        qType: "Part 1 Places",
        type: "choice",
        prompt: "3. Current departure point for the dolphin boat:",
        options: ["A. North Pier", "B. Harbour Dredge Dock", "C. Lighthouse Jetty"],
        answer: "C. Lighthouse Jetty",
        explanation: {
          uz: "VAQT / O'ZGARISH TUZOG'I: North Pier eski bukletda bo'lgan, hozir ta'mirda — barcha kemalar Lighthouse Jetty'dan ketadi → C.",
          en: "CHANGE-OF-PLAN TRAP: North Pier is closed for dredging; departures moved to Lighthouse Jetty → C."
        }
      },
      {
        id: "LQ4",
        qType: "Part 1 Plural (-s)",
        type: "input",
        prompt: "4. Visitors must wear their own ________ (TWO WORDS) inside the sea cave.",
        answer: "waterproof boots",
        accepted: ["waterproof boots"],
        explanation: {
          uz: "KO'PLIK (-S) VA INKOR TUZOG'I: 'helmets' va 'torches' bepul beriladi; o'zingiz kiyishingiz shart bo'lgan narsa — 'waterproof boots' (-s tushib qolmasin!).",
          en: "PLURAL (-S) & NEGATION: Helmets and torches are supplied; visitors must wear 'waterproof boots'."
        }
      }
    ]
  },
  L_CAM12_T2: {
    id: "L_CAM12_T2",
    title: "Part 3 Academic Seminar: Urban Micro-Forests Research (Cam 13–14 Style)",
    transcript: [
      { speaker: "Dr Evans", text: "Sara, Omar — let's check your dissertation draft on Akira Miyawaki urban micro-forests. What was your main takeaway from the Birmingham plot?", tag: "normal" },
      { speaker: "Omar", text: "At first I expected the soil sensor logs to show a huge drop in heavy-metal contamination within twelve months.", tag: "distractor", qRef: "L2Q1" },
      { speaker: "Sara", text: "Yeah, though the chemical levels barely shifted in year one. What genuinely shocked both of us was that native moth biodiversity tripled compared to conventional park lawns.", tag: "evidence", qRef: "L2Q1" },
      { speaker: "Omar", text: "Agreed — three times as many pollinator species in a plot no bigger than a tennis court.", tag: "evidence", qRef: "L2Q1" },
      { speaker: "Dr Evans", text: "Compelling data. Now, why did you drop the citizen-science mobile app from phase two?", tag: "normal" },
      { speaker: "Sara", text: "The software licence was actually free through the faculty, Dr Evans, yet volunteers kept misidentifying juvenile tree saplings, which skewed our growth statistics.", tag: "evidence", qRef: "L2Q2" },
      { speaker: "Dr Evans", text: "Fair point. For your final presentation, focus your slides on drought resilience rather than planting costs.", tag: "evidence", qRef: "L2Q3" }
    ],
    questions: [
      {
        id: "L2Q1",
        qType: "Part 3 Agreement MCQ",
        type: "choice",
        prompt: "1. What do BOTH students agree was the most striking first-year result?",
        options: [
          "A. A rapid decline in soil heavy-metal levels",
          "B. A sharp rise in local insect variety",
          "C. Lower maintenance costs than municipal parks"
        ],
        answer: "B. A sharp rise in local insect variety",
        explanation: {
          uz: "KELISHUV + PARAPHRASE: 'native moth biodiversity tripled / pollinator species' = 'a sharp rise in local insect variety' (ikkalasi tasdiqladi) → B.",
          en: "CONSENSUS + PARAPHRASE: 'moth biodiversity tripled / pollinator species' maps to 'a sharp rise in local insect variety' → B."
        }
      },
      {
        id: "L2Q2",
        qType: "Part 3 Cause MCQ",
        type: "choice",
        prompt: "2. Why did the students stop using the citizen-science mobile app?",
        options: [
          "A. The university licence proved too expensive.",
          "B. Public participants recorded inaccurate species data.",
          "C. Volunteers lost interest after the first month."
        ],
        answer: "B. Public participants recorded inaccurate species data.",
        explanation: {
          uz: "DISTRACTOR: Litsenziya bepul edi ('actually free'). Asl sabab: ko'ngillilar nihollarni noto'g'ri ajratib statistikani buzgan ('misidentifying juvenile tree saplings') → B.",
          en: "DISTRACTOR: Licence was free; volunteers misidentified saplings ('recorded inaccurate species data') → B."
        }
      },
      {
        id: "L2Q3",
        qType: "Part 3 Notes",
        type: "input",
        prompt: "3. Dr Evans advises focusing the final slides on ________ (TWO WORDS).",
        answer: "drought resilience",
        accepted: ["drought resilience"],
        explanation: {
          uz: "CONTRAST ('rather than planting costs'): Professor 'focus your slides on drought resilience' dedi.",
          en: "CONTRAST SIGNAL: 'focus your slides on drought resilience rather than planting costs'."
        }
      }
    ]
  }
};

export const READING_TESTS = {
  R_CAM12_T1: {
    id: "R_CAM12_T1",
    title: "The Cork Oak & Sustainable Bio-Packaging Revolution",
    badge: "Cambridge 12 Style • T/F/NG + Gap-Fill",
    minutes: 20,
    paragraphs: [
      {
        label: "A",
        text: "Cork — the thick, elastic outer bark of the Mediterranean evergreen oak (Quercus suber) — possesses a cellular architecture unmatched by synthetic polymers. Each cubic centimetre contains roughly forty million air-filled hexagonal cells coated in suberin, a waxy substance rendering the bark simultaneously buoyant, fire-resistant, and impermeable to liquids."
      },
      {
        label: "B",
        text: "Unlike commercial timber operations, harvesting cork never requires felling a single tree. Skilled extractors, known in Portugal as tiradores, slice away the outer bark using curved axes only after a sapling reaches twenty-five years of age. Even then, the initial 'virgin' stripping yields coarse, irregular planks suitable solely for floor insulation rather than bottle stoppers."
      },
      {
        label: "C",
        text: "Subsequent harvests follow a strict nine-year recovery cycle, and a healthy oak typically produces commercial-grade stoppers for well over a century. Paradoxically, periodic bark removal stimulates carbon sequestration: stripped cork oaks absorb up to three times more atmospheric carbon dioxide while regenerating their protective sheath than unharvested oaks of identical age."
      },
      {
        label: "D",
        text: "During the late 1990s, cheap aluminium screw-caps and plastic plugs threatened to collapse traditional Iberian cork estates. Yet growing consumer alarm over microplastic contamination in beverages has triggered a dramatic reversal, prompting aerospace engineers and luxury wineries alike to sign decade-long supply contracts — although global cork acreage has not yet expanded beyond its historic Mediterranean belt."
      }
    ],
    questions: [
      {
        id: "RQ1",
        qType: "T/F/NG",
        type: "choice",
        prompt: "1. Artificial plastics have recently replicated the exact cellular structure of natural cork.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        answer: "FALSE",
        evidencePara: "A",
        explanation: {
          uz: "FALSE (Qarama-qarshi fakt): Paragraf A da po'kak hujayra tuzilishi sun'iy polimerlarda uchramasligi ('unmatched by synthetic polymers') aniq yozilgan.",
          en: "FALSE: Paragraph A states cork possesses 'a cellular architecture unmatched by synthetic polymers'."
        }
      },
      {
        id: "RQ2",
        qType: "T/F/NG",
        type: "choice",
        prompt: "2. Bark collected during a tree's very first harvest is used to manufacture wine bottle stoppers.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        answer: "FALSE",
        evidencePara: "B",
        explanation: {
          uz: "QUALIFIER TUZOG'I ('solely for floor insulation rather than bottle stoppers'): Birinchi 'virgin' hosil shisha qopqog'iga EMAS, faqat pol izolyatsiyasiga yaraydi → FALSE.",
          en: "QUALIFIER TRAP: Paragraph B notes the initial virgin bark is 'suitable solely for floor insulation rather than bottle stoppers' → FALSE."
        }
      },
      {
        id: "RQ3",
        qType: "T/F/NG",
        type: "choice",
        prompt: "3. Portuguese cork harvesters earn higher wages than traditional timber workers.",
        options: ["TRUE", "FALSE", "NOT GIVEN"],
        answer: "NOT GIVEN",
        evidencePara: "B",
        explanation: {
          uz: "NOT GIVEN: Paragraf B da 'tiradores' ustalarining mahorati aytilgan, ammo ularning maoshi (wages) yog'och kesuvchilar bilan umuman taqqoslanmagan!",
          en: "NOT GIVEN: Paragraph B mentions skilled tiradores and timber operations, but makes zero mention or comparison of wages."
        }
      },
      {
        id: "RQ4",
        qType: "Gap-Fill",
        type: "input",
        prompt: "4. Complete the note (ONE OR TWO WORDS): Stripped cork oaks capture triple the CO2 while regrowing their ________.",
        answer: "protective sheath",
        accepted: ["protective sheath", "sheath", "bark"],
        evidencePara: "C",
        explanation: {
          uz: "PARAPHRASE ('capture' = 'absorb', 'regrowing' = 'regenerating'): Paragraf C oxiridan 'protective sheath' aynan olinadi.",
          en: "PARAPHRASE ('capture' = 'absorb', 'regrowing' = 'regenerating'): Exact words in Paragraph C: 'protective sheath'."
        }
      },
      {
        id: "RQ5",
        qType: "Gap-Fill",
        type: "input",
        prompt: "5. Complete the note (ONE OR TWO WORDS): Demand for natural cork rebounded due to public concern about ________ in drinks.",
        answer: "microplastic contamination",
        accepted: ["microplastic contamination", "microplastics"],
        evidencePara: "D",
        explanation: {
          uz: "PARAPHRASE ('public concern' = 'consumer alarm', 'drinks' = 'beverages'): Paragraf D da 'microplastic contamination' turibdi.",
          en: "PARAPHRASE ('public concern' = 'consumer alarm', 'drinks' = 'beverages'): Exact phrase in Paragraph D: 'microplastic contamination'."
        }
      }
    ]
  },
  R_CAM12_T2: {
    id: "R_CAM12_T2",
    title: "Algorithmic Pricing & The Illusion of Consumer Choice",
    badge: "Cambridge 14–16 Style • Headings + MCQ",
    minutes: 20,
    paragraphs: [
      {
        label: "A",
        text: "For most of the twentieth century, changing retail prices carried tangible physical friction: supermarkets printed paper shelf tags and mailed seasonal catalogues months in advance. Today's dynamic pricing algorithms recalculate airfares, ride-hail surcharges, and grocery discounts thousands of times per hour in response to competitor stock levels and local weather."
      },
      {
        label: "B",
        text: "Proponents contend that real-time price elasticity benefits thrifty shoppers by discounting perishable goods before spoilage and smoothing peak congestion. However, behavioural audits conducted across four thousand online households demonstrated that personalized discount timers induced impulsive purchases 41 percent more frequently than static clearance labels, even when final unit prices were identical."
      },
      {
        label: "C",
        text: "More troubling to antitrust regulators is tacit algorithmic collusion. When rival firms deploy self-learning pricing software trained to maximize long-term margins rather than short-term market share, competing bots independently learn to avoid price wars — maintaining artificially elevated prices without a single human executive ever exchanging a message."
      }
    ],
    questions: [
      {
        id: "R2Q1",
        qType: "Matching Headings",
        type: "choice",
        prompt: "1. Choose the best heading for Paragraph A:",
        options: [
          "i. Why printed supermarket catalogues failed financially",
          "ii. From slow manual price updates to instant automated adjustments",
          "iii. How weather forecasts determine airline ticket taxes"
        ],
        answer: "ii. From slow manual price updates to instant automated adjustments",
        evidencePara: "A",
        explanation: {
          uz: "PARAGRAF DNKsi: 20-asrdagi qog'oz narxnomalardan bugungi soatiga ming marta avtomatik o'zgaradigan algoritmlarga o'tish → ii.",
          en: "PARAGRAPH DNA: Contrasts historical physical price-change friction against modern hourly algorithmic recalculation → ii."
        }
      },
      {
        id: "R2Q2",
        qType: "Matching Headings",
        type: "choice",
        prompt: "2. Choose the best heading for Paragraph B:",
        options: [
          "i. Psychological triggers that drive unplanned buying despite claimed savings",
          "ii. Reducing food waste in European grocery chains",
          "iii. Consumer boycotts against ride-hailing platforms"
        ],
        answer: "i. Psychological triggers that drive unplanned buying despite claimed savings",
        evidencePara: "B",
        explanation: {
          uz: "CONTRAST ('However...'): Birinchi gapda tarafdorlarning da'vosi aytilib, 'However' dan keyin taymerlar 41% ko'proq impulsiv xaridga undashi isbotlangan → i.",
          en: "POST-PIVOT THESIS: After noting proponents' claims, 'However' reveals personalized timers trigger 41% more impulsive purchases → i."
        }
      },
      {
        id: "R2Q3",
        qType: "Multiple Choice",
        type: "choice",
        prompt: "3. Why does 'tacit algorithmic collusion' worry regulators in Paragraph C?",
        options: [
          "A. Company directors secretly meet to share software code.",
          "B. Competing programs keep prices high without human coordination.",
          "C. Smaller retailers cannot afford machine-learning servers."
        ],
        answer: "B. Competing programs keep prices high without human coordination.",
        evidencePara: "C",
        explanation: {
          uz: "PARAPHRASE: 'maintaining artificially elevated prices without a single human executive ever exchanging a message' = 'keep prices high without human coordination' → B.",
          en: "PARAPHRASE: 'maintaining artificially elevated prices without a single human executive ever exchanging a message' → B."
        }
      }
    ]
  }
};

export const PARAPHRASE_PAIRS = [
  { id: "PP1", q: "unmatched by synthetic polymers", p: "not replicated by artificial plastics", uz: "Sun'iy plastmassalar takrorlay olmaydigan" },
  { id: "PP2", q: "solely for floor insulation", p: "exclusively used to insulate flooring", uz: "Faqatgina pol izolyatsiyasi uchun ('solely' = 'only/exclusively')" },
  { id: "PP3", q: "public concern over drinks", p: "consumer alarm regarding beverages", uz: "Iste'molchilarning ichimliklar bo'yicha xavotiri" },
  { id: "PP4", q: "capture atmospheric CO2", p: "absorb carbon dioxide from the air", uz: "Havodagi karbonat angidridni yutish" },
  { id: "PP5", q: "unplanned buying behaviour", p: "impulsive consumer purchases", uz: "O'ylamasdan / rejasiz xarid qilish" },
  { id: "PP6", q: "keep prices high without human contact", p: "maintain elevated prices unaided", uz: "Inson aralashuvisiz narxlarni sun'iy baland ushlash" },
  { id: "PP7", q: "a sharp rise in insect variety", p: "native moth biodiversity tripled", uz: "Hasharotlar xilma-xilligining keskin oshishi" },
  { id: "PP8", q: "too costly to upgrade", p: "prohibitively expensive to retrofit", uz: "Qayta jihozlash haddan tashqari qimmat" },
  { id: "PP9", q: "initial research findings", p: "preliminary study results", uz: "Dastlabki tadqiqot natijalari" },
  { id: "PP10", q: "compulsory for every housing project", p: "mandated across all residential construction", uz: "Barcha uy-joy qurilishi uchun majburiy" }
];

export const COHORT_PEERS = [
  { name: "Madina K. (Toshkent)", startBand: 5.5, currentBand: 8.0, streak: 19, xp: 4850 },
  { name: "Javohir T. (Samarqand)", startBand: 5.0, currentBand: 7.5, streak: 18, xp: 4610 },
  { name: "Nilufar A. (Farg'ona)", startBand: 6.5, currentBand: 8.5, streak: 17, xp: 4340 },
  { name: "Sardorbek M. (Buxoro)", startBand: 4.5, currentBand: 6.5, streak: 15, xp: 3920 },
  { name: "Dilnoza R. (Namangan)", startBand: 7.0, currentBand: 8.5, streak: 14, xp: 3680 },
  { name: "Bekzod N. (Xorazm)", startBand: 5.5, currentBand: 7.0, streak: 11, xp: 2890 }
];
