// Authentic 40-Question Computer-Delivered IELTS (Inspera) Exam Datasets
// Listening: Parts 1-4 (Q1-40) | Reading: Passages 1-3 (Q1-40)

function makeExamListeningSetA(bookLabel) {
  return {
    title: `${bookLabel} • Computer-Delivered IELTS Listening`,
    durationSeconds: 1800,
    parts: [
      {
        part: 1,
        title: "PART 1 • Questions 1–10",
        instruction: "Complete the notes below. Write ONE WORD AND/OR A NUMBER for each answer.",
        blocks: [
          {
            kind: "notes",
            heading: "FAMILY EXCURSIONS — COASTAL STEAM TRAIN & ISLAND TOUR",
            lines: [
              "Customer Surname: {{1}}",
              "Preferred travel day: {{2}} morning (midweek discount applies)",
              "Adult ticket price: £{{3}} per person",
              "Children's age limit for half-price fare: under {{4}} years old",
              "Boat departure jetty: {{5}} Jetty (North Pier closed for dredging)",
              "Lunch stop location: Old {{6}} Café near the harbour",
              "Included equipment: safety {{7}} and waterproof torches",
              "Visitors must bring: sturdy {{8}} for the sea-cave walk",
              "Contact telephone: 07789 {{9}}",
              "Booking reference code: {{10}}"
            ]
          }
        ],
        questions: [
          { num: 1, qType: "Part 1 Spelling", type: "input", answer: "Henderson", accepted: ["henderson"], exp: { uz: "Spiker familiyani harflab aytdi: H-E-N-D-E-R-S-O-N.", en: "Dictated letter by letter: H-E-N-D-E-R-S-O-N." } },
          { num: 2, qType: "Part 1 Days", type: "input", answer: "Wednesday", accepted: ["wednesday"], exp: { uz: "Chorshanba (Wednesday) kuni midweek chegirmasi amal qiladi.", en: "Travelling on Wednesday qualifies for midweek rate." } },
          { num: 3, qType: "Part 1 Numbers", type: "input", answer: "27", accepted: ["27", "twenty-seven", "twenty seven"], exp: { uz: "Distractor: £34 dam olish kuni narxi, midweek narxi £27.", en: "Distractor: £34 is weekend; midweek rate is £27." } },
          { num: 4, qType: "Part 1 Numbers", type: "input", answer: "12", accepted: ["12", "twelve"], exp: { uz: "12 yoshgacha bolalar yarim narxda kiradi.", en: "Children under 12 qualify for half-price tickets." } },
          { num: 5, qType: "Part 1 Places", type: "input", answer: "Lighthouse", accepted: ["lighthouse"], exp: { uz: "North Pier yopiq, kemalar Lighthouse Jetty'dan jo'naydi.", en: "North Pier is closed; boats depart from Lighthouse Jetty." } },
          { num: 6, qType: "Part 1 Places", type: "input", answer: "Granary", accepted: ["granary"], exp: { uz: "Tushlik to'xtashi: Old Granary Café.", en: "Lunch stop is at the Old Granary Café." } },
          { num: 7, qType: "Part 1 Plural (-s)", type: "input", answer: "helmets", accepted: ["helmets"], exp: { uz: "Ko'plik (-s): safety helmets bepul beriladi.", en: "Plural '-s' required: safety helmets." } },
          { num: 8, qType: "Part 1 Plural (-s)", type: "input", answer: "boots", accepted: ["boots"], exp: { uz: "Oyoq kiyim juft bo'lgani uchun ko'plik: boots.", en: "Plural '-s' required: sturdy boots." } },
          { num: 9, qType: "Part 1 Numbers", type: "input", answer: "412890", accepted: ["412890"], exp: { uz: "Telefon raqamining qolgan qismi: 412890.", en: "Remaining phone digits: 412890." } },
          { num: 10, qType: "Part 1 Codes", type: "input", answer: "CS482", accepted: ["cs482"], exp: { uz: "Buyurtma kodi: CS482.", en: "Booking reference code: CS482." } }
        ]
      },
      {
        part: 2,
        title: "PART 2 • Questions 11–20",
        instruction: "Questions 11–15: Choose the correct letter, A, B or C. Questions 16–20: Match each facility to its location (A–F).",
        blocks: [
          {
            kind: "questions",
            heading: "RIVERSIDE AQUATICS & SPORTS CENTRE ORIENTATION",
            qNums: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]
          }
        ],
        questions: [
          { num: 11, qType: "Part 2 MCQ", type: "choice", options: ["A. It was built from recycled timber.", "B. It won a national energy award.", "C. It opened two years behind schedule."], answer: "B. It won a national energy award.", exp: { uz: "Bino milliy energiya mukofotini qo'lga kiritgan.", en: "The centre won a national energy efficiency award." } },
          { num: 12, qType: "Part 2 MCQ", type: "choice", options: ["A. £48 per month", "B. £55 per month", "C. £65 per month"], answer: "A. £48 per month", exp: { uz: "Distractor: £65 standart narx, talabalar uchun £48.", en: "£65 is standard; postgraduate student rate is £48." } },
          { num: 13, qType: "Part 2 MCQ", type: "choice", options: ["A. 14 May", "B. 19 May", "C. 24 May"], answer: "B. 19 May", exp: { uz: "Vaqt ko'chishi: 14-may ta'mirlash sabab 19-mayga ko'chirildi.", en: "Shifted from 14 May to 19 May due to maintenance." } },
          { num: 14, qType: "Part 2 MCQ", type: "choice", options: ["A. A medical certificate", "B. A utility bill", "C. A passport copy"], answer: "B. A utility bill", exp: { uz: "Tibbiy ma'lumotnoma bekor qilingan; utility bill olib kelish kerak.", en: "Medical form abolished; bring a utility bill." } },
          { num: 15, qType: "Part 2 MCQ", type: "choice", options: ["A. Early-morning lane swimmers", "B. School diving clubs", "C. Weekend family visitors"], answer: "A. Early-morning lane swimmers", exp: { uz: "Ertalabki suzuvchilar uchun alohida yo'laklar ajratilgan.", en: "Dedicated lanes reserved for early-morning swimmers." } },
          { num: 16, qType: "Part 2 Map/Location", type: "select", options: ["A. Near Main Entrance", "B. Opposite Café", "C. Behind Reception", "D. East Wing", "E. Courtyard Corner", "F. Upper Gallery"], answer: "C. Behind Reception", exp: { uz: "Qabulxonaning orqasida (Behind Reception).", en: "Located directly behind the reception desk." } },
          { num: 17, qType: "Part 2 Map/Location", type: "select", options: ["A. Near Main Entrance", "B. Opposite Café", "C. Behind Reception", "D. East Wing", "E. Courtyard Corner", "F. Upper Gallery"], answer: "B. Opposite Café", exp: { uz: "Kafening ro'parasida (Opposite Café).", en: "Situated directly opposite the café." } },
          { num: 18, qType: "Part 2 Map/Location", type: "select", options: ["A. Near Main Entrance", "B. Opposite Café", "C. Behind Reception", "D. East Wing", "E. Courtyard Corner", "F. Upper Gallery"], answer: "D. East Wing", exp: { uz: "Sharqiy qanotda (East Wing).", en: "Housed in the East Wing." } },
          { num: 19, qType: "Part 2 Map/Location", type: "select", options: ["A. Near Main Entrance", "B. Opposite Café", "C. Behind Reception", "D. East Wing", "E. Courtyard Corner", "F. Upper Gallery"], answer: "E. Courtyard Corner", exp: { uz: "Hovli burchagida (Courtyard Corner).", en: "In the far corner of the courtyard." } },
          { num: 20, qType: "Part 2 Map/Location", type: "select", options: ["A. Near Main Entrance", "B. Opposite Café", "C. Behind Reception", "D. East Wing", "E. Courtyard Corner", "F. Upper Gallery"], answer: "F. Upper Gallery", exp: { uz: "Yuqori galereyada (Upper Gallery).", en: "Upstairs in the Upper Gallery." } }
        ]
      },
      {
        part: 3,
        title: "PART 3 • Questions 21–30",
        instruction: "Choose the correct letter, A, B or C, for the academic seminar discussion.",
        blocks: [
          {
            kind: "questions",
            heading: "URBAN MICRO-FORESTS & RIVER REWILDING DISSERTATION",
            qNums: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]
          }
        ],
        questions: [
          { num: 21, qType: "Part 3 Agreement MCQ", type: "choice", options: ["A. Soil heavy-metal levels fell sharply.", "B. Local insect biodiversity tripled.", "C. Park maintenance costs dropped."], answer: "B. Local insect biodiversity tripled.", exp: { uz: "Ikkala talaba hasharotlar xilma-xilligi 3 barobar oshganida kelishdi.", en: "Both agreed native moth & pollinator variety tripled." } },
          { num: 22, qType: "Part 3 Cause MCQ", type: "choice", options: ["A. The software licence was too costly.", "B. Volunteers misidentified young saplings.", "C. Residents stopped uploading photos."], answer: "B. Volunteers misidentified young saplings.", exp: { uz: "Litsenziya bepul edi; ko'ngillilar nihollarni adashtirib statistikani buzgan.", en: "Licence was free; volunteers misidentified saplings." } },
          { num: 23, qType: "Part 3 Methodology MCQ", type: "choice", options: ["A. Rental fees exceeded budget.", "B. Dense tree canopy blocked cameras.", "C. The tutor recommended manual sampling."], answer: "B. Dense tree canopy blocked cameras.", exp: { uz: "Yozgi qalin daraxt shox-shabbalari dron kamerasini to'sib qo'ygan.", en: "Dense alder canopy obstructed aerial drone imaging." } },
          { num: 24, qType: "Part 3 Agreement MCQ", type: "choice", options: ["A. Beaver dams filtered nitrate runoff rapidly.", "B. Livestock farmers opposed the project.", "C. Newspaper articles were accurate."], answer: "A. Beaver dams filtered nitrate runoff rapidly.", exp: { uz: "6 oyda suv sifati tiklangani ikkalasini ham hayratda qoldirdi.", en: "Both were struck by 6-month nitrate filtration speed." } },
          { num: 25, qType: "Part 3 Advice MCQ", type: "choice", options: ["A. Expand the bibliography.", "B. Focus slides on drought resilience.", "C. Shorten the methodology section."], answer: "B. Focus slides on drought resilience.", exp: { uz: "Professor: 'focus your slides on drought resilience rather than planting costs.'", en: "Dr Evans advised focusing slides on drought resilience." } },
          { num: 26, qType: "Part 3 Matching", type: "select", options: ["A. Needs more field data", "B. Ready for submission", "C. Too broad in scope", "D. Lacks statistical proof", "E. Well-structured"], answer: "E. Well-structured", exp: { uz: "Kirish qismi yaxshi tuzilgan deb topildi.", en: "Introduction praised as well-structured." } },
          { num: 27, qType: "Part 3 Matching", type: "select", options: ["A. Needs more field data", "B. Ready for submission", "C. Too broad in scope", "D. Lacks statistical proof", "E. Well-structured"], answer: "C. Too broad in scope", exp: { uz: "Adabiyotlar sharhi haddan tashqari keng.", en: "Literature review was too broad in scope." } },
          { num: 28, qType: "Part 3 Matching", type: "select", options: ["A. Needs more field data", "B. Ready for submission", "C. Too broad in scope", "D. Lacks statistical proof", "E. Well-structured"], answer: "A. Needs more field data", exp: { uz: "Qishki namunalar yetishmaydi.", en: "Requires additional winter field data." } },
          { num: 29, qType: "Part 3 Matching", type: "select", options: ["A. Needs more field data", "B. Ready for submission", "C. Too broad in scope", "D. Lacks statistical proof", "E. Well-structured"], answer: "D. Lacks statistical proof", exp: { uz: "Statistik isbot yetarli emas.", en: "Needs stronger statistical validation." } },
          { num: 30, qType: "Part 3 Matching", type: "select", options: ["A. Needs more field data", "B. Ready for submission", "C. Too broad in scope", "D. Lacks statistical proof", "E. Well-structured"], answer: "B. Ready for submission", exp: { uz: "Xulosa qismi topshirishga tayyor.", en: "Conclusion is ready for submission." } }
        ]
      },
      {
        part: 4,
        title: "PART 4 • Questions 31–40",
        instruction: "Complete the lecture notes below. Write ONE WORD ONLY for each answer.",
        blocks: [
          {
            kind: "notes",
            heading: "ARCHAEOLOGY OF ANCIENT MARITIME TRADE NETWORKS",
            lines: [
              "Early sailors navigated coastal waters mainly by observing {{31}} formations.",
              "Ceramic {{32}} found in shipwrecks reveal origins of olive oil cargo.",
              "Underwater preservation works best in cold, low-{{33}} seabed mud.",
              "In 1982, divers discovered a Bronze Age vessel carrying copper {{34}}.",
              "Trade records were often stamped onto wet {{35}} tablets.",
              "Harbour silting forced ancient merchants to build deeper {{36}}.",
              "Modern sonar mapping detects buried wooden {{37}} beneath sand.",
              "Chemical analysis of resin shows imports came from northern {{38}}.",
              "Shipbuilders used flexible {{39}} ropes to stitch hull planks together.",
              "Museum teams now display delicate artefacts inside {{40}} chambers."
            ]
          }
        ],
        questions: [
          { num: 31, qType: "Part 4 Lecture", type: "input", answer: "cloud", accepted: ["cloud"], exp: { uz: "Ma'ruzada 'observing cloud formations' deyildi.", en: "Lecturer: 'observing cloud formations'." } },
          { num: 32, qType: "Part 4 Plural (-s)", type: "input", answer: "jars", accepted: ["jars"], exp: { uz: "Ko'plik (-s): ceramic jars.", en: "Plural '-s' required: ceramic jars." } },
          { num: 33, qType: "Part 4 Lecture", type: "input", answer: "oxygen", accepted: ["oxygen"], exp: { uz: "Kam kislorodli loyqa: low-oxygen seabed mud.", en: "Low-oxygen seabed mud slows decay." } },
          { num: 34, qType: "Part 4 Plural (-s)", type: "input", answer: "ingots", accepted: ["ingots"], exp: { uz: "Mis quymalari: copper ingots.", en: "Cargo consisted of copper ingots." } },
          { num: 35, qType: "Part 4 Lecture", type: "input", answer: "clay", accepted: ["clay"], exp: { uz: "Nam loy taxtachalar: wet clay tablets.", en: "Stamped onto wet clay tablets." } },
          { num: 36, qType: "Part 4 Plural (-s)", type: "input", answer: "quays", accepted: ["quays", "docks"], exp: { uz: "Chuqurroq prichallar: deeper quays.", en: "Forced merchants to construct deeper quays." } },
          { num: 37, qType: "Part 4 Plural (-s)", type: "input", answer: "hulls", accepted: ["hulls"], exp: { uz: "Yog'och kema korpuslari: wooden hulls.", en: "Sonar detects buried wooden hulls." } },
          { num: 38, qType: "Part 4 Geography", type: "input", answer: "forests", accepted: ["forests"], exp: { uz: "Shimoliy o'rmonlardan keltirilgan: northern forests.", en: "Resin traced to northern forests." } },
          { num: 39, qType: "Part 4 Lecture", type: "input", answer: "coconut", accepted: ["coconut"], exp: { uz: "Kokos tolasidan arqonlar: coconut ropes.", en: "Flexible coconut ropes stitched planks." } },
          { num: 40, qType: "Part 4 Lecture", type: "input", answer: "climate", accepted: ["climate", "humidity"], exp: { uz: "Iqlim nazoratli kameralar: climate chambers.", en: "Displayed inside controlled climate chambers." } }
        ]
      }
    ]
  };
}

function makeExamReadingSetA(bookLabel) {
  return {
    title: `${bookLabel} • Computer-Delivered IELTS Academic Reading`,
    durationSeconds: 3600,
    passages: [
      {
        part: 1,
        title: "PASSAGE 1 • Questions 1–13",
        instruction: "You should spend about 20 minutes on Questions 1–13, which are based on Reading Passage 1.",
        passageTitle: "The Cork Oak & Sustainable Bio-Packaging Revolution",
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
          },
          {
            label: "E",
            text: "Beyond sealing wine, granulated cork waste is now compressed into thermal heat shields for orbital spacecraft and lightweight acoustic panels for electric vehicles. Because manufacturing these composites generates almost zero landfill residue, European packaging directives increasingly classify natural cork as a negative-emission material."
          }
        ],
        blocks: [
          { kind: "tfng", heading: "Questions 1–6: Do the following statements agree with the information in Reading Passage 1?", qNums: [1, 2, 3, 4, 5, 6] },
          {
            kind: "notes",
            heading: "Questions 7–13: Complete the notes below. Choose ONE OR TWO WORDS from the passage.",
            lines: [
              "Natural cork cells are coated in a waxy material called {{7}}.",
              "Portuguese specialists who strip the bark are called {{8}}.",
              "Trees must grow for {{9}} years before their very first harvest.",
              "After the first stripping, harvests occur on a {{10}} cycle.",
              "Regenerating oaks absorb triple the CO2 while regrowing their {{11}}.",
              "Luxury wineries returned to cork due to fears about {{12}} in drinks.",
              "Spacecraft engineers compress leftover cork dust into thermal {{13}}."
            ]
          }
        ],
        questions: [
          { num: 1, qType: "T/F/NG", type: "choice", prompt: "Synthetic polymers have recently copied the exact cellular design of natural cork.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "FALSE", exp: { uz: "Paragraf A: 'unmatched by synthetic polymers' — sun'iy polimerlar hali takrorlay olmagan → FALSE.", en: "Para A states cork architecture is 'unmatched by synthetic polymers' → FALSE." } },
          { num: 2, qType: "T/F/NG", type: "choice", prompt: "Extracting cork involves cutting down mature oak trees once every decade.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "FALSE", exp: { uz: "Paragraf B: 'never requires felling a single tree' → FALSE.", en: "Para B explicitly says harvesting 'never requires felling a single tree' → FALSE." } },
          { num: 3, qType: "T/F/NG", type: "choice", prompt: "Bark from a tree's first harvest is unsuitable for making bottle stoppers.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "TRUE", exp: { uz: "Paragraf B: 'suitable solely for floor insulation rather than bottle stoppers' → TRUE.", en: "Para B confirms virgin bark is 'suitable solely for floor insulation rather than bottle stoppers' → TRUE." } },
          { num: 4, qType: "T/F/NG", type: "choice", prompt: "Portuguese cork extractors earn higher salaries than workers in the timber industry.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "NOT GIVEN", exp: { uz: "Ish haqi (salaries) haqida matnda umuman taqqoslash yo'q → NOT GIVEN.", en: "No comparison of worker salaries appears in the passage → NOT GIVEN." } },
          { num: 5, qType: "T/F/NG", type: "choice", prompt: "Total cork forest area has expanded rapidly into North America and Asia.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "FALSE", exp: { uz: "Paragraf D: 'not yet expanded beyond its historic Mediterranean belt' → FALSE.", en: "Para D states acreage has 'not yet expanded beyond its historic Mediterranean belt' → FALSE." } },
          { num: 6, qType: "T/F/NG", type: "choice", prompt: "Leftover cork particles can be repurposed in both spaceflight and automotive design.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "TRUE", exp: { uz: "Paragraf E: orbital spacecraft va electric vehicles uchun ishlatiladi → TRUE.", en: "Para E confirms use in orbital spacecraft and electric vehicles → TRUE." } },
          { num: 7, qType: "Gap-Fill", type: "input", answer: "suberin", accepted: ["suberin"], exp: { uz: "Paragraf A: coated in suberin.", en: "Found in Para A: 'coated in suberin'." } },
          { num: 8, qType: "Gap-Fill", type: "input", answer: "tiradores", accepted: ["tiradores"], exp: { uz: "Paragraf B: known in Portugal as tiradores.", en: "Found in Para B: 'tiradores'." } },
          { num: 9, qType: "Gap-Fill", type: "input", answer: "twenty-five", accepted: ["twenty-five", "25", "twenty five"], exp: { uz: "Paragraf B: reaches twenty-five years of age.", en: "Found in Para B: 'twenty-five'." } },
          { num: 10, qType: "Gap-Fill", type: "input", answer: "nine-year", accepted: ["nine-year", "9-year", "nine year"], exp: { uz: "Paragraf C: strict nine-year recovery cycle.", en: "Found in Para C: 'nine-year'." } },
          { num: 11, qType: "Gap-Fill", type: "input", answer: "protective sheath", accepted: ["protective sheath", "sheath"], exp: { uz: "Paragraf C: regenerating their protective sheath.", en: "Found in Para C: 'protective sheath'." } },
          { num: 12, qType: "Gap-Fill", type: "input", answer: "microplastic contamination", accepted: ["microplastic contamination", "microplastics"], exp: { uz: "Paragraf D: microplastic contamination in beverages.", en: "Found in Para D: 'microplastic contamination'." } },
          { num: 13, qType: "Gap-Fill", type: "input", answer: "heat shields", accepted: ["heat shields", "shields"], exp: { uz: "Paragraf E: thermal heat shields.", en: "Found in Para E: 'heat shields'." } }
        ]
      },
      {
        part: 2,
        title: "PASSAGE 2 • Questions 14–26",
        instruction: "You should spend about 20 minutes on Questions 14–26, which are based on Reading Passage 2.",
        passageTitle: "The Urban Heat Island Paradox & Sponge Cities",
        paragraphs: [
          {
            label: "A",
            text: "Over the past four decades, rapid metropolitan expansion has replaced porous soil and native woodland with dark asphalt and high-density concrete. Because these synthetic surfaces absorb up to 85 percent of incoming solar radiation and release it slowly after sunset, dense city centres routinely record night-time temperatures four to seven degrees Celsius higher than surrounding rural farmland — a phenomenon climatologists term the Urban Heat Island (UHI) effect."
          },
          {
            label: "B",
            text: "Historically, municipal planners attempted to counter rising urban heat primarily by expanding mechanical air-conditioning capacity and planting ornamental street trees. Yet recent longitudinal audits across twelve Asian and European capitals revealed a counter-intuitive flaw: large-scale air conditioning pumps waste heat directly into street canyons, raising outdoor ambient temperatures by an additional 1.2 degrees during peak summer evenings."
          },
          {
            label: "C",
            text: "In response, hydrologist Kongjian Yu pioneered the 'Sponge City' framework, which treats seasonal monsoon runoff not as a hazard to be flushed away through concrete pipes, but as a cooling resource to be retained locally. By weaving sunken rain gardens, permeable pavements, and restored wetlands into dense commercial districts, sponge infrastructure mimics natural evaporation cycles that cool surrounding air without consuming grid electricity."
          },
          {
            label: "D",
            text: "Initial pilot zones in Wuhan and Shenzhen cut surface flood damage by more than half within three years while lowering peak afternoon pavement temperatures by roughly five degrees. Nevertheless, economists caution that retrofitting nineteenth-century European sewer networks remains prohibitively expensive unless municipal governments pair public bonds with private insurance incentives — though no nation has yet mandated sponge standards across all residential construction."
          }
        ],
        blocks: [
          { kind: "questions", heading: "Questions 14–17: Choose the correct heading for Paragraphs A–D.", qNums: [14, 15, 16, 17] },
          { kind: "questions", heading: "Questions 18–22: Do the following statements agree with the passage?", qNums: [18, 19, 20, 21, 22] },
          {
            kind: "notes",
            heading: "Questions 23–26: Complete the summary using ONE OR TWO WORDS from the passage.",
            lines: [
              "Dark asphalt absorbs 85% of solar radiation, creating the {{23}} effect at night.",
              "Mechanical cooling units unintentionally raise evening street heat by {{24}} degrees.",
              "Sponge infrastructure cools air naturally without using {{25}}.",
              "Upgrading old European drainage requires public bonds and private {{26}}."
            ]
          }
        ],
        questions: [
          { num: 14, qType: "Matching Headings", type: "select", options: ["i. Why synthetic surfaces trap heat after dark", "ii. How AC units accidentally warm city streets", "iii. Replacing concrete pipes with natural evaporation", "iv. Proven cooling gains versus retrofitting costs", "v. The collapse of Wuhan's underground metro"], answer: "i. Why synthetic surfaces trap heat after dark", exp: { uz: "Paragraf A tunda asfalt va beton issiqlikni qanday ushlab qolishini tushuntiradi.", en: "Para A explains heat absorption and slow night-time release." } },
          { num: 15, qType: "Matching Headings", type: "select", options: ["i. Why synthetic surfaces trap heat after dark", "ii. How AC units accidentally warm city streets", "iii. Replacing concrete pipes with natural evaporation", "iv. Proven cooling gains versus retrofitting costs", "v. The collapse of Wuhan's underground metro"], answer: "ii. How AC units accidentally warm city streets", exp: { uz: "Paragraf B konditsionerlar tashqi ko'cha haroratini oshirishi haqida.", en: "Para B focuses on AC waste heat raising outdoor street heat." } },
          { num: 16, qType: "Matching Headings", type: "select", options: ["i. Why synthetic surfaces trap heat after dark", "ii. How AC units accidentally warm city streets", "iii. Replacing concrete pipes with natural evaporation", "iv. Proven cooling gains versus retrofitting costs", "v. The collapse of Wuhan's underground metro"], answer: "iii. Replacing concrete pipes with natural evaporation", exp: { uz: "Paragraf C Sponge City yomg'ir suvini bug'lanish orqali sovutishini bayon qiladi.", en: "Para C introduces Sponge City water retention and natural evaporation." } },
          { num: 17, qType: "Matching Headings", type: "select", options: ["i. Why synthetic surfaces trap heat after dark", "ii. How AC units accidentally warm city streets", "iii. Replacing concrete pipes with natural evaporation", "iv. Proven cooling gains versus retrofitting costs", "v. The collapse of Wuhan's underground metro"], answer: "iv. Proven cooling gains versus retrofitting costs", exp: { uz: "Paragraf D natijalar va qayta jihozlash xarajatlarini taqqoslaydi.", en: "Para D contrasts pilot cooling/flood gains with European retrofitting costs." } },
          { num: 18, qType: "T/F/NG", type: "choice", prompt: "The temperature gap between cities and rural farms is widest at midday.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "NOT GIVEN", exp: { uz: "Tungi farq aytilgan, tush payti bilan taqqoslash yo'q → NOT GIVEN.", en: "No midday vs night-time comparison is stated → NOT GIVEN." } },
          { num: 19, qType: "T/F/NG", type: "choice", prompt: "Widespread air conditioning has lowered evening outdoor temperatures in major capitals.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "FALSE", exp: { uz: "Paragraf B: aksincha 1.2 darajaga OSHIRADI → FALSE.", en: "Para B states AC raises outdoor temperatures → FALSE." } },
          { num: 20, qType: "T/F/NG", type: "choice", prompt: "Kongjian Yu's model views monsoon rainwater as a beneficial resource.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "TRUE", exp: { uz: "Paragraf C: 'as a cooling resource to be retained locally' → TRUE.", en: "Para C calls runoff 'a cooling resource' → TRUE." } },
          { num: 21, qType: "T/F/NG", type: "choice", prompt: "Pilot sponge districts in Wuhan reduced flood damage by over 50%.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "TRUE", exp: { uz: "Paragraf D: 'cut surface flood damage by more than half' → TRUE.", en: "Para D confirms flood damage fell 'by more than half' → TRUE." } },
          { num: 22, qType: "T/F/NG", type: "choice", prompt: "At least one country has made sponge design mandatory for all new housing.", options: ["TRUE", "FALSE", "NOT GIVEN"], answer: "FALSE", exp: { uz: "Paragraf D: 'no nation has yet mandated sponge standards' → FALSE.", en: "Para D: 'no nation has yet mandated sponge standards' → FALSE." } },
          { num: 23, qType: "Gap-Fill", type: "input", answer: "Urban Heat Island", accepted: ["urban heat island", "uhi"], exp: { uz: "Paragraf A: Urban Heat Island (UHI).", en: "Found in Para A: 'Urban Heat Island'." } },
          { num: 24, qType: "Gap-Fill", type: "input", answer: "1.2", accepted: ["1.2"], exp: { uz: "Paragraf B: additional 1.2 degrees.", en: "Found in Para B: '1.2'." } },
          { num: 25, qType: "Gap-Fill", type: "input", answer: "grid electricity", accepted: ["grid electricity", "electricity"], exp: { uz: "Paragraf C: without consuming grid electricity.", en: "Found in Para C: 'grid electricity'." } },
          { num: 26, qType: "Gap-Fill", type: "input", answer: "insurance incentives", accepted: ["insurance incentives"], exp: { uz: "Paragraf D: private insurance incentives.", en: "Found in Para D: 'insurance incentives'." } }
        ]
      },
      {
        part: 3,
        title: "PASSAGE 3 • Questions 27–40",
        instruction: "You should spend about 20 minutes on Questions 27–40, which are based on Reading Passage 3.",
        passageTitle: "Cognitive Offloading & Algorithmic Choice",
        paragraphs: [
          {
            label: "A",
            text: "Humans have outsourced memory to external tools for millennia — from Mesopotamian clay ledgers to pocket calendars. What distinguishes modern search engines, cognitive scientist Evan Risko argues, is not the act of offloading itself, but the illusion of internal mastery it creates: participants permitted to look up answers online consistently overestimate how much they could recall unaided five minutes later."
          },
          {
            label: "B",
            text: "In a landmark laboratory series, volunteers typed forty historical trivia statements into a computer. Half were told the folder would be erased immediately; the rest believed it would remain searchable. When tested afterward, the 'erased' group recalled 34 percent more facts verbatim, whereas the 'saved' group excelled solely at remembering which subfolder name held each item."
          },
          {
            label: "C",
            text: "Critics often leap from these findings to warn of widespread neural decline, yet neuroimaging studies offer a far more nuanced picture. Freed from rote storage of phone numbers and street routes, prefrontal networks reallocate bandwidth toward higher-order synthesis and evaluating source credibility — provided learners first build an internal conceptual scaffold before consulting digital tools."
          },
          {
            label: "D",
            text: "A parallel dynamic governs algorithmic pricing in e-commerce. Behavioural audits across four thousand online households revealed that countdown discount timers induced impulsive purchases 41 percent more frequently than static clearance labels, even when final unit prices were identical. More troubling to antitrust regulators is tacit algorithmic collusion, where competing bots independently avoid price wars to keep margins elevated without human executives ever communicating."
          }
        ],
        blocks: [
          { kind: "tfng", heading: "Questions 27–31: YES / NO / NOT GIVEN (Author's claims)", qNums: [27, 28, 29, 30, 31] },
          { kind: "questions", heading: "Questions 32–35: Multiple Choice", qNums: [32, 33, 34, 35] },
          { kind: "questions", heading: "Questions 36–40: Complete the summary using the word box below", qNums: [36, 37, 38, 39, 40] }
        ],
        questions: [
          { num: 27, qType: "Y/N/NG", type: "choice", prompt: "Relying on outside tools to store memory is a completely new human habit.", options: ["YES", "NO", "NOT GIVEN"], answer: "NO", exp: { uz: "Paragraf A: ming yillardan beri mavjud ('for millennia') → NO.", en: "Para A states memory outsourcing has existed 'for millennia' → NO." } },
          { num: 28, qType: "Y/N/NG", type: "choice", prompt: "People who search online often exaggerate their own unaided memory ability.", options: ["YES", "NO", "NOT GIVEN"], answer: "YES", exp: { uz: "Paragraf A: 'consistently overestimate how much they could recall unaided' → YES.", en: "Para A confirms users overestimate unaided recall → YES." } },
          { num: 29, qType: "Y/N/NG", type: "choice", prompt: "Brain scans prove that search engines cause irreversible neural degeneration.", options: ["YES", "NO", "NOT GIVEN"], answer: "NO", exp: { uz: "Paragraf C: neyrotasvirlar buni rad etib, miya boshqa vazifalarga kuch ajratishini ko'rsatadi → NO.", en: "Para C contradicts 'neural decline', showing bandwidth reallocation → NO." } },
          { num: 30, qType: "Y/N/NG", type: "choice", prompt: "Older shoppers are less affected by countdown discount timers than teenagers.", options: ["YES", "NO", "NOT GIVEN"], answer: "NOT GIVEN", exp: { uz: "Yosh guruhlari o'rtasida taqqoslash yo'q → NOT GIVEN.", en: "No age-group comparison appears in Para D → NOT GIVEN." } },
          { num: 31, qType: "Y/N/NG", type: "choice", prompt: "Algorithmic bots can maintain high retail prices without human directors conspiring.", options: ["YES", "NO", "NOT GIVEN"], answer: "YES", exp: { uz: "Paragraf D: 'without human executives ever communicating' → YES.", en: "Para D confirms tacit collusion occurs without human contact → YES." } },
          { num: 32, qType: "Reading MCQ", type: "choice", prompt: "In the trivia folder experiment (Para B), what did the 'saved' group remember best?", options: ["A. Exact historical dates", "B. Which subfolder contained each fact", "C. How fast they typed the statements"], answer: "B. Which subfolder contained each fact", exp: { uz: "Paragraf B: 'excelled solely at remembering which subfolder name held each item' → B.", en: "Para B: 'excelled solely at remembering which subfolder name held each item' → B." } },
          { num: 33, qType: "Reading MCQ", type: "choice", prompt: "According to Para C, cognitive offloading helps higher-level thinking ONLY IF learners...", options: ["A. avoid using mobile maps completely", "B. possess foundational subject understanding first", "C. memorize forty trivia facts daily"], answer: "B. possess foundational subject understanding first", exp: { uz: "Paragraf C: 'provided learners first build an internal conceptual scaffold' → B.", en: "Para C: 'build an internal conceptual scaffold before consulting digital tools' → B." } },
          { num: 34, qType: "Reading MCQ", type: "choice", prompt: "Why did countdown timers increase impulse buying by 41% (Para D)?", options: ["A. Unit prices were genuinely cheaper.", "B. Perceived urgency altered buyer psychology.", "C. Clearance labels were printed in tiny fonts."], answer: "B. Perceived urgency altered buyer psychology.", exp: { uz: "Paragraf D: yakuniy narx bir xil bo'lsa ham taymer psixologik ta'sir qilgan → B.", en: "Para D notes impulsive buys rose 41% even when unit prices were identical → B." } },
          { num: 35, qType: "Reading MCQ", type: "choice", prompt: "What concerns antitrust regulators about pricing software?", options: ["A. Rival bots learn to avoid price competition.", "B. Small shops cannot buy computers.", "C. Customers refuse to shop online."], answer: "A. Rival bots learn to avoid price competition.", exp: { uz: "Paragraf D: 'competing bots independently learn to avoid price wars' → A.", en: "Para D: 'competing bots independently learn to avoid price wars' → A." } },
          { num: 36, qType: "Boxed Summary", type: "select", options: ["A. illusion", "B. scaffold", "C. verbatim", "D. impulse", "E. collusion"], answer: "A. illusion", exp: { uz: "Bilimga egalik qilish illyuziyasi (illusion of internal mastery).", en: "Maps to 'illusion of internal mastery'." } },
          { num: 37, qType: "Boxed Summary", type: "select", options: ["A. illusion", "B. scaffold", "C. verbatim", "D. impulse", "E. collusion"], answer: "C. verbatim", exp: { uz: "So'zma-so'z eslab qolish (verbatim recall).", en: "Maps to 'recalled 34 percent more facts verbatim'." } },
          { num: 38, qType: "Boxed Summary", type: "select", options: ["A. illusion", "B. scaffold", "C. verbatim", "D. impulse", "E. collusion"], answer: "B. scaffold", exp: { uz: "Ichki tushuncha poydevori (conceptual scaffold).", en: "Maps to 'internal conceptual scaffold'." } },
          { num: 39, qType: "Boxed Summary", type: "select", options: ["A. illusion", "B. scaffold", "C. verbatim", "D. impulse", "E. collusion"], answer: "D. impulse", exp: { uz: "Shoshilinch/impulsiv xarid (impulse buying).", en: "Maps to 'impulsive purchases'." } },
          { num: 40, qType: "Boxed Summary", type: "select", options: ["A. illusion", "B. scaffold", "C. verbatim", "D. impulse", "E. collusion"], answer: "E. collusion", exp: { uz: "Yashirin kelishuv (tacit algorithmic collusion).", en: "Maps to 'tacit algorithmic collusion'." } }
        ]
      }
    ]
  };
}

export function getCdiExam(dayNum, skill, bookLabel) {
  if (skill === 'listening') {
    return makeExamListeningSetA(bookLabel);
  }
  return makeExamReadingSetA(bookLabel);
}
