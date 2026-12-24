// Bolti commentary ki natural Hindi awaaz — server se ban kar aati hai.
// Raasta: Microsoft Edge ki free read-aloud awaaz (hi-IN Madhur / Rehaan,
// dono mardana, natural Hindi). Koi API key nahi, koi paisa nahi.
// Commentary ka text Roman Hindi mein hota hai; awaaz natural bole isliye
// yahan use Devanagari mein badla jata hai (screen par Roman hi dikhta hai).
// Agar ye raasta kabhi band ho jaye to client phone ki awaaz par gir jata hai.

// ---------- Roman Hindi -> Devanagari ----------
const DICT = {
  // aam Hindi shabd
  hai: 'है', hain: 'हैं', ho: 'हो', hoga: 'होगा', hogi: 'होगी', honge: 'होंगे',
  hua: 'हुआ', hui: 'हुई', hue: 'हुए', hona: 'होना', hone: 'होने', hota: 'होता',
  hoti: 'होती', hote: 'होते', mein: 'में', ne: 'ने', ka: 'का', ki: 'की', ke: 'के',
  ko: 'को', se: 'से', par: 'पर', aur: 'और', ye: 'ये', yeh: 'यह', woh: 'वह', wo: 'वो',
  bhi: 'भी', nahi: 'नहीं', nahin: 'नहीं', kya: 'क्या', ab: 'अब', to: 'तो', hi: 'ही',
  ek: 'एक', do: 'दो', teen: 'तीन', chaar: 'चार', paanch: 'पांच', chhe: 'छह',
  saat: 'सात', aath: 'आठ', nau: 'नौ', das: 'दस', gyarah: 'ग्यारह', baarah: 'बारह',
  main: 'मैं', hum: 'हम', aap: 'आप', aapka: 'आपका', aapke: 'आपके', aapki: 'आपकी',
  mere: 'मेरे', mera: 'मेरा', meri: 'मेरी', saath: 'साथ', doston: 'दोस्तों',
  swagat: 'स्वागत', dhanyavaad: 'धन्यवाद', shukriya: 'शुक्रिया', namaskar: 'नमस्कार',
  raha: 'रहा', rahi: 'रही', rahe: 'रहे', gaya: 'गया', gayi: 'गई', gaye: 'गए',
  chahiye: 'चाहिए', sakta: 'सकता', sakti: 'सकती', sakte: 'सकते', koi: 'कोई',
  kuch: 'कुछ', sab: 'सब', sabhi: 'सभी', har: 'हर', is: 'इस', us: 'उस', iss: 'इस',
  jo: 'जो', jab: 'जब', tab: 'तब', agar: 'अगर', magar: 'मगर', lekin: 'लेकिन',
  kyunki: 'क्योंकि', isliye: 'इसलिए', phir: 'फिर', fir: 'फिर', aaj: 'आज',
  kal: 'कल', abhi: 'अभी', pehle: 'पहले', baad: 'बाद', beech: 'बीच', upar: 'ऊपर',
  neeche: 'नीचे', andar: 'अंदर', bahar: 'बाहर', saamne: 'सामने', peeche: 'पीछे',
  paas: 'पास', door: 'दूर', taraf: 'तरफ', ore: 'ओर', liye: 'लिए', bina: 'बिना',
  sirf: 'सिर्फ', bas: 'बस', bahut: 'बहुत', zyada: 'ज़्यादा', kam: 'कम', bada: 'बड़ा',
  badi: 'बड़ी', bade: 'बड़े', chhota: 'छोटा', chhoti: 'छोटी', naya: 'नया',
  nayi: 'नई', naye: 'नए', purana: 'पुराना', achha: 'अच्छा', achhi: 'अच्छी',
  achhe: 'अच्छे', sahi: 'सही', galat: 'गलत', poora: 'पूरा', poori: 'पूरी',
  poore: 'पूरे', aadha: 'आधा', taaza: 'ताज़ा', khaas: 'ख़ास', shandaar: 'शानदार',
  kamaal: 'कमाल', dhamaal: 'धमाल', romanch: 'रोमांच', romanchak: 'रोमांचक',
  mahaul: 'माहौल', maidan: 'मैदान', khiladi: 'खिलाड़ी', khiladiyon: 'खिलाड़ियों',
  naam: 'नाम', baat: 'बात', baatein: 'बातें', charcha: 'चर्चा', haalat: 'हालत',
  surat: 'सूरत', pal: 'पल', samay: 'समय', ghadi: 'घड़ी', jeet: 'जीत', haar: 'हार',
  jeetne: 'जीतने', jeetega: 'जीतेगा', jeeti: 'जीती', jeeta: 'जीता', haara: 'हारा',
  mauka: 'मौका', mauke: 'मौके', dabav: 'दबाव', hausla: 'हौसला', hausle: 'हौसले',
  khel: 'खेल', khela: 'खेला', kheli: 'खेली', khelna: 'खेलना', khelte: 'खेलते',
  khelta: 'खेलता', khelti: 'खेलती', kar: 'कर', kiya: 'किया', ki2: 'की', karein: 'करें',
  karte: 'करते', karta: 'करता', karti: 'करती', karna: 'करना', karke: 'करके',
  diya: 'दिया', di: 'दी', diye: 'दिए', liya: 'लिया', li: 'ली', liye2: 'लिए',
  bana: 'बना', bani: 'बनी', bane: 'बने', banana: 'बनाना', banaya: 'बनाया',
  aaya: 'आया', aayi: 'आई', aaye: 'आए', aana: 'आना', aaiye: 'आइए', aao: 'आओ',
  gaya2: 'गया', ja: 'जा', jaa: 'जा', jaye: 'जाए', jayega: 'जाएगा', jayegi: 'जाएगी',
  raha2: 'रहा', milkar: 'मिलकर', milke: 'मिलकर', mil: 'मिल', mila: 'मिला',
  mili: 'मिली', mile: 'मिले', milega: 'मिलेगा', suniye: 'सुनिए', suno: 'सुनो',
  dekho: 'देखो', dekhiye: 'देखिए', dekhna: 'देखना', dekhte: 'देखते', dikha: 'दिखा',
  dikhi: 'दिखी', dikhe: 'दिखे', dikh: 'दिख', raha3: 'रहा', bola: 'बोला',
  bol: 'बोल', bolte: 'बोलते', kahna: 'कहना', kaha: 'कहा', kehta: 'कहता',
  lag: 'लग', laga: 'लगा', lagi: 'लगी', lage: 'लगे', lagega: 'लगेगा', lagta: 'लगता',
  lagti: 'लगती', lagatar: 'लगातार', jud: 'जुड़', juda: 'जुड़ा', jude: 'जुड़े',
  judaa: 'जुड़ा', khatam: 'ख़त्म', shuru: 'शुरू', shuruaat: 'शुरुआत', aakhir: 'आख़िर',
  aakhri: 'आख़िरी', agli: 'अगली', agla: 'अगला', agle: 'अगले', pichhli: 'पिछली',
  pichhla: 'पिछला', pichhle: 'पिछले', dusra: 'दूसरा', dusri: 'दूसरी', dusre: 'दूसरे',
  pehla: 'पहला', pehli: 'पहली', dono: 'दोनों', teeno: 'तीनों', chaaron: 'चारों',
  wahi: 'वही', yahi: 'यही', waisa: 'वैसा', aisa: 'ऐसा', aisi: 'ऐसी', aise: 'ऐसे',
  kaisa: 'कैसा', kaisi: 'कैसी', kaise: 'कैसे', kitna: 'कितना', kitni: 'कितनी',
  kitne: 'कितने', kab: 'कब', kahan: 'कहाँ', kahaan: 'कहाँ', kaun: 'कौन',
  kis: 'किस', kiske: 'किसके', kisi: 'किसी', koi2: 'कोई', chahe: 'चाहे',
  chaahe: 'चाहे', zaroor: 'ज़रूर', zaroorat: 'ज़रूरत', shayad: 'शायद',
  bilkul: 'बिल्कुल', sach: 'सच', sachmuch: 'सचमुच', waqai: 'वाकई',
  arz: 'अर्ज़', shayari: 'शायरी', sunahra: 'सुनहरा', itihaas: 'इतिहास',
  jashn: 'जश्न', taaliyan: 'तालियाँ', taaliyon: 'तालियों', goonj: 'गूंज',
  goonji: 'गूंजी', goonja: 'गूंजा', shor: 'शोर', sannata: 'सन्नाटा',
  chhaya: 'छाया', chhayi: 'छाई', dil: 'दिल', jaan: 'जान', saans: 'साँस',
  dhadak: 'धड़क', tez: 'तेज़', tezi: 'तेज़ी', dheere: 'धीरे', sambhal: 'संभाल',
  sambhala: 'संभाला', sambhalna: 'संभालना', sambhalte: 'संभालते', soch: 'सोच',
  sochna: 'सोचना', socha: 'सोचा', samajh: 'समझ', samjha: 'समझा', samjhe: 'समझे',
  samajhna: 'समझना', nazar: 'नज़र', khabar: 'ख़बर', asar: 'असर', farq: 'फ़र्क़',
  wajah: 'वजह', sabab: 'सबब', koshish: 'कोशिश', mehnat: 'मेहनत', phal: 'फल',
  inaam: 'इनाम', pehchaan: 'पहचान', shaan: 'शान', jaan2: 'जान', daur: 'दौर',
  kahani: 'कहानी', rawaani: 'रवानी', meherbaani: 'मेहरबानी', majboor: 'मजबूर',
  dhokha: 'धोखा', muskuraya: 'मुस्कुराया', badal: 'बदल', badla: 'बदला',
  badli: 'बदली', badle: 'बदले', badlaav: 'बदलाव', palat: 'पलट', palta: 'पलटा',
  mod: 'मोड़', rukh: 'रुख़', disha: 'दिशा', manzil: 'मंज़िल', kadam: 'कदम',
  baaki: 'बाकी', bacha: 'बचा', bache: 'बचे', bachi: 'बची', bachaana: 'बचाना',
  bachana: 'बचाना', bachaya: 'बचाया', roka: 'रोका', rok: 'रोक', roke: 'रोके',
  ruk: 'रुक', ruka: 'रुका', ruke: 'रुके', chal: 'चल', chala: 'चला', chali: 'चली',
  chale: 'चले', chalega: 'चलेगा', chalna: 'चलना', chalte: 'चलते', chaal: 'चाल',
  uth: 'उठ', utha: 'उठा', uthi: 'उठी', uthaya: 'उठाया', gira: 'गिरा', giri: 'गिरी',
  gire: 'गिरे', girna: 'गिरना', girta: 'गिरता', gira2: 'गिरा', giraaya: 'गिराया',
  maara: 'मारा', maari: 'मारी', maare: 'मारे', maarna: 'मारना', ghuma: 'घूमा',
  ghumaya: 'घुमाया', ghumaa: 'घूमा', dhakela: 'धकेला', nikli: 'निकली',
  nikla: 'निकला', nikle: 'निकले', nikli2: 'निकली', gayi2: 'गई', seema: 'सीमा',
  paar: 'पार', aasmaan: 'आसमान', hawa: 'हवा', zameen: 'ज़मीन', mitti: 'मिट्टी',
  ghaas: 'घास', sookhi: 'सूखी', geeli: 'गीली', nami: 'नमी', subah: 'सुबह',
  shaam: 'शाम', raat: 'रात', din: 'दिन', dopahar: 'दोपहर', garmi: 'गर्मी',
  thand: 'ठंड', baarish: 'बारिश', dhoop: 'धूप', hawaayein: 'हवाएँ',
  taakat: 'ताक़त', zor: 'ज़ोर', dum: 'दम', josh: 'जोश', junoon: 'जुनून',
  sabr: 'सब्र', thahraav: 'ठहराव', raftaar: 'रफ़्तार', gati: 'गति',
  chauka: 'चौका', chhakka: 'छक्का', ardhashatak: 'अर्धशतक', shatak: 'शतक',
  paari: 'पारी', gend: 'गेंद', gendbaazi: 'गेंदबाज़ी', gendbaaz: 'गेंदबाज़',
  ballebaaz: 'बल्लेबाज़', ballebaazi: 'बल्लेबाज़ी', jodi: 'जोड़ी',
  saajhedaari: 'साझेदारी', saathi: 'साथी', chhor: 'छोर', sire: 'सिरे',
  kinara: 'किनारा', kinaara: 'किनारा', kone: 'कोने', beechon: 'बीचों',
  khaali: 'ख़ाली', bhara: 'भरा', bhari: 'भरी', bhare: 'भरे', bhari2: 'भरी',
  khula: 'खुला', khuli: 'खुली', khule: 'खुले', band: 'बंद', bandh: 'बंध',
  tha: 'था', thi: 'थी', the: 'थे', raha4: 'रहा', hain2: 'हैं', hoon: 'हूँ',
  hun: 'हूँ', tum: 'तुम', tumhara: 'तुम्हारा', unka: 'उनका', unki: 'उनकी',
  unke: 'उनके', inka: 'इनका', iska: 'इसका', iski: 'इसकी', iske: 'इसके',
  uska: 'उसका', uski: 'उसकी', uske: 'उसके', jiska: 'जिसका', jismein: 'जिसमें',
  jisme: 'जिसमें', jise: 'जिसे', jise2: 'जिसे', use: 'उसे', ise: 'इसे',
  unhe: 'उन्हें', unhen: 'उन्हें', inhe: 'इन्हें', aapko: 'आपको', humko: 'हमको',
  hamein: 'हमें', hame: 'हमें', mujhe: 'मुझे', tujhe: 'तुझे', khud: 'ख़ुद',
  apna: 'अपना', apni: 'अपनी', apne: 'अपने', apko: 'आपको', waala: 'वाला',
  wala: 'वाला', wali: 'वाली', wale: 'वाले', waali: 'वाली', waale: 'वाले',
  tarah: 'तरह', tareeke: 'तरीके', tareeka: 'तरीका', hisaab: 'हिसाब',
  hisab: 'हिसाब', andaaz: 'अंदाज़', andaza: 'अंदाज़ा', andaaza: 'अंदाज़ा',
  lagbhag: 'लगभग', takreeban: 'तक़रीबन', kareeb: 'क़रीब', qareeb: 'क़रीब',
  kul: 'कुल', jod: 'जोड़', joda: 'जोड़ा', jodi2: 'जोड़ी', ghata: 'घटा',
  ghate: 'घटे', badha: 'बढ़ा', badhi: 'बढ़ी', badhe: 'बढ़े', badh: 'बढ़',
  badhna: 'बढ़ना', badhta: 'बढ़ता', badhti: 'बढ़ती', badhte: 'बढ़ते',
  chadha: 'चढ़ा', chadhi: 'चढ़ी', chadhe: 'चढ़े', utra: 'उतरा', utri: 'उतरी',
  utara: 'उतारा', utaraa: 'उतारा', aage: 'आगे', aagey: 'आगे', peechhe: 'पीछे',
  idhar: 'इधर', udhar: 'उधर', jidhar: 'जिधर', kidhar: 'किधर', yahan: 'यहाँ',
  wahan: 'वहाँ', jahaan: 'जहाँ', kahin: 'कहीं', kahin2: 'कहीं', kahin3: 'कहीं',
  hamesha: 'हमेशा', kabhi: 'कभी', aksar: 'अक्सर', roz: 'रोज़', har2: 'हर',
  ek2: 'एक', koi3: 'कोई', kuchh: 'कुछ', kuch2: 'कुछ', thoda: 'थोड़ा',
  thodi: 'थोड़ी', thode: 'थोड़े', zyada2: 'ज़्यादा', jyaada: 'ज़्यादा',
  kam2: 'कम', kamse: 'कम से', sabse: 'सबसे', sabse2: 'सबसे', behad: 'बेहद',
  inteha: 'इंतिहा', had: 'हद', hadd: 'हद', seema2: 'सीमा', kinare: 'किनारे',
  // cricket ke English shabd — Hindi lehje mein
  cricket: 'क्रिकेट', wicket: 'विकेट', wickets: 'विकेट', boundary: 'बाउंड्री',
  score: 'स्कोर', run: 'रन', runs: 'रन', ball: 'बॉल', balls: 'बॉल',
  over: 'ओवर', overs: 'ओवर', team: 'टीम', teams: 'टीमें', batsman: 'बैट्समैन',
  batsmen: 'बैट्समैन', bowler: 'बॉलर', bowlers: 'बॉलर', batting: 'बैटिंग',
  bowling: 'बॉलिंग', partnership: 'पार्टनरशिप', pitch: 'पिच',
  commentary: 'कमेंट्री', commentator: 'कमेंटेटर', expert: 'एक्सपर्ट',
  analysis: 'एनालिसिस', target: 'टारगेट', innings: 'इनिंग्स', inning: 'इनिंग',
  striker: 'स्ट्राइकर', non: 'नॉन', free: 'फ्री', hit: 'हिट', wide: 'वाइड',
  no: 'नो', bye: 'बाय', leg: 'लेग', out: 'आउट', dot: 'डॉट', shot: 'शॉट',
  shots: 'शॉट', cover: 'कवर', slip: 'स्लिप', fielder: 'फील्डर', field: 'फील्ड',
  captain: 'कैप्टन', pressure: 'प्रेशर', rate: 'रेट', man: 'मैन', of: 'ऑफ',
  the: 'द', match: 'मैच', matches: 'मैच', final: 'फाइनल', semi: 'सेमी',
  tournament: 'टूर्नामेंट', live: 'लाइव', radio: 'रेडियो', hero: 'हीरो',
  stump: 'स्टंप', stumps: 'स्टंप', catch: 'कैच', bowled: 'बोल्ड', lbw: 'एल बी डब्ल्यू',
  runout: 'रन आउट', hat: 'हैट', trick: 'ट्रिक', milestone: 'माइलस्टोन',
  century: 'सेंचुरी', fifty: 'फिफ्टी', six: 'सिक्स', four: 'फोर', single: 'सिंगल',
  double: 'डबल', yorker: 'यॉर्कर', bouncer: 'बाउंसर', spin: 'स्पिन',
  spinner: 'स्पिनर', swing: 'स्विंग', seam: 'सीम', pace: 'पेस', power: 'पावर',
  play: 'प्ले', death: 'डेथ', slog: 'स्लॉग', sweep: 'स्वीप', drive: 'ड्राइव',
  pull: 'पुल', hook: 'हुक', cut: 'कट', defence: 'डिफेंस', defend: 'डिफेंड',
  appeal: 'अपील', umpire: 'अंपायर', decision: 'डिसीजन', review: 'रिव्यू',
  crowd: 'क्राउड', stadium: 'स्टेडियम', ground: 'ग्राउंड', pavilion: 'पवेलियन',
  crease: 'क्रीज़', guard: 'गार्ड', stance: 'स्टांस', timing: 'टाइमिंग',
  placement: 'प्लेसमेंट', gap: 'गैप', circle: 'सर्कल', rope: 'रोप',
  fence: 'फेंस', stands: 'स्टैंड्स', dressing: 'ड्रेसिंग', room: 'रूम',
  dugout: 'डगआउट', physio: 'फिज़ियो', injury: 'इंजरी', substitute: 'सब्स्टीट्यूट',
  retired: 'रिटायर्ड', hurt: 'हर्ट', super: 'सुपर', tie: 'टाई', toss: 'टॉस',
  chase: 'चेज़', required: 'रिक्वायर्ड', current: 'करंट', net: 'नेट',
  economy: 'इकोनॉमी', average: 'एवरेज', strike: 'स्ट्राइक', maiden: 'मेडन',
  spell: 'स्पेल', attack: 'अटैक', line: 'लाइन', length: 'लेंथ', channel: 'चैनल',
  corridor: 'कॉरिडोर', bounce: 'बाउंस', turn: 'टर्न', grip: 'ग्रिप', dew: 'ड्यू',
  grass: 'ग्रास', cracks: 'क्रैक्स', rough: 'रफ', footmarks: 'फुटमार्क्स',
  variable: 'वेरिएबल', true: 'ट्रू', flat: 'फ्लैट', belter: 'बेल्टर',
  point: 'पॉइंट', points: 'पॉइंट', percent: 'प्रतिशत', jersey: 'जर्सी',
  number: 'नंबर', record: 'रिकॉर्ड', career: 'करियर', profile: 'प्रोफ़ाइल',
  orange: 'ऑरेंज', purple: 'पर्पल', cap: 'कैप', trophy: 'ट्रॉफ़ी',
  champion: 'चैंपियन', champions: 'चैंपियन', winner: 'विनर', winners: 'विनर',
  form: 'फ़ॉर्म', class: 'क्लास', quality: 'क्वालिटी', talent: 'टैलेंट',
  experience: 'एक्सपीरियंस', senior: 'सीनियर', junior: 'जूनियर', young: 'यंग',
  star: 'स्टार', superstar: 'सुपरस्टार', legend: 'लेजेंड', king: 'किंग',
  kings: 'किंग्स', strikers: 'स्ट्राइकर्स', club: 'क्लब', academy: 'एकेडमी',
  gaya: 'गया', morhar: 'मोरहर', bihar: 'बिहार', local: 'लोकल', scoring: 'स्कोरिंग',
  bolti: 'बोलती', discuss: 'डिस्कस', udd: 'उड़', uda: 'उड़ा', udi: 'उड़ी',
  teesra: 'तीसरा', teesri: 'तीसरी', bat: 'बैट', mach: 'मच', macha: 'मचा',
  muft: 'मुफ़्त', milegi: 'मिलेगी', bolegi: 'बोलेगी', chalegi: 'चलेगी',
  lagegi: 'लगेगी', karegi: 'करेगी', khelegi: 'खेलेगी', aayegi: 'आएगी',
  rahegi: 'रहेगी', badhegi: 'बढ़ेगी', giregi: 'गिरेगी', udegi: 'उड़ेगी',
  vs: 'बनाम', mukabla: 'मुकाबला', mukable: 'मुकाबले', mukablon: 'मुकाबलों',
  // naam
  affan: 'अफ्फान', ansari: 'अंसारी', mohammad: 'मोहम्मद', mohammed: 'मोहम्मद',
  nafees: 'नफ़ीस', kumar: 'कुमार', singh: 'सिंह', yadav: 'यादव', verma: 'वर्मा',
  sharma: 'शर्मा', gupta: 'गुप्ता', khan: 'ख़ान', ali: 'अली', ahmad: 'अहमद',
  ahmed: 'अहमद', raza: 'रज़ा', imran: 'इमरान', salman: 'सलमान', asif: 'आसिफ़',
  danish: 'दानिश', faizan: 'फ़ैज़ान', shahid: 'शाहिद', nadeem: 'नदीम',
  akhtar: 'अख़्तर', wasim: 'वसीम', arman: 'अरमान', armaan: 'अरमान',
  sameer: 'समीर', javed: 'जावेद', arjun: 'अर्जुन', rohit: 'रोहित',
  suraj: 'सूरज', vikash: 'विकास', vikas: 'विकास', deepak: 'दीपक',
  rahul: 'राहुल', amit: 'अमित', sonu: 'सोनू', pankaj: 'पंकज', ravi: 'रवि',
  shankar: 'शंकर', kunal: 'कुणाल', abhikush: 'अभिकुश', raja: 'राजा',
  raju: 'राजू', manish: 'मनीष', sandeep: 'संदीप', ankit: 'अंकित',
  sachin: 'सचिन', virat: 'विराट', dhoni: 'धोनी', kapil: 'कपिल',
  guru: 'गुरु', daud: 'दौड़', aaram: 'आराम', ghumana: 'घुमाना',
  bhaag: 'भाग', sajana: 'सजाना', sajani: 'सजानी', lapak: 'लपक', dhoondha: 'ढूंढा', dhoondh: 'ढूंढ', dhoondhna: 'ढूंढना',
  scoreboard: 'स्कोरबोर्ड', kho: 'खो', chuki: 'चुकी', chuke: 'चुके', rank: 'रैंक', dahaade: 'दहाड़े', lapakna: 'लपकना',
  paseene: 'पसीने', chhoot: 'छूट', sehmat: 'सहमत', nabz: 'नब्ज़',
  jhoom: 'झूम', hairaani: 'हैरानी', kasawat: 'कसावट', mutthi: 'मुट्ठी',
  pariksha: 'परीक्षा', jaldbazi: 'जल्दबाज़ी', kadwa: 'कड़वा', nirala: 'निराला',
  ujala: 'उजाला', bolbala: 'बोलबाला', raani: 'रानी', baazi: 'बाज़ी',
  jama: 'जमा', kama: 'कमा', khoob: 'ख़ूब', kehne: 'कहने', wah: 'वाह',
  chhod: 'छोड़', hon: 'हों', rekha: 'रेखा', sazaa: 'सज़ा', naram: 'नरम',
  hichak: 'हिचक', taal: 'ताल', kandhon: 'कंधों', bojh: 'बोझ',
  raasta: 'रास्ता', sajawat: 'सजावट', sajane: 'सजाने', sair: 'सैर',
  nazara: 'नज़ारा', dhajjiyan: 'धज्जियाँ', charam: 'चरम', saansein: 'साँसें',
  phool: 'फूल', hongi: 'होंगी', darwaze: 'दरवाज़े', chook: 'चूक',
  chooka: 'चूका', nirash: 'निराश', viraam: 'विराम', lehar: 'लहर',
  shikaar: 'शिकार', keeper: 'कीपर', chaukanna: 'चौकन्ना', khalta: 'खलता',
  mehenga: 'महँगा', mehngi: 'महँगी', pair: 'पैर', elaan: 'ऐलान',
  toofaan: 'तूफ़ान', bauchhaar: 'बौछार', yaadgaar: 'यादगार', kamaan: 'कमान',
  teer: 'तीर', sukoon: 'सुकून', aankhon: 'आँखों', lay: 'लय', jami: 'जमी',
  jamti: 'जमती', gehra: 'गहरा', gehri: 'गहरी', bold: 'बोल्ड',
  clarity: 'क्लैरिटी', perfection: 'परफ़ेक्शन', andaaz: 'अंदाज़',
  muhavara: 'मुहावरा', muhavare: 'मुहावरे', shaan2: 'शान',
};

const CONS = {
  chh: 'छ', kh: 'ख', gh: 'घ', jh: 'झ', th: 'थ', dh: 'ध', ph: 'फ', bh: 'भ',
  sh: 'श', zh: 'झ़', ng: 'ङ', ny: 'ञ', tr: 'त्र', gy: 'ज्ञ',
  k: 'क', g: 'ग', c: 'क', j: 'ज', t: 'त', d: 'द', n: 'न', p: 'प', b: 'ब',
  m: 'म', y: 'य', r: 'र', l: 'ल', v: 'व', w: 'व', s: 'स', h: 'ह', f: 'फ़',
  z: 'ज़', q: 'क़', x: 'क्स',
};
const VOWEL_SIGN = { aa: 'ा', ee: 'ी', oo: 'ू', ai: 'ै', au: 'ौ', a: '', i: 'ि', u: 'ु', e: 'े', o: 'ो' };
const VOWEL_FULL = { aa: 'आ', ee: 'ई', oo: 'ऊ', ai: 'ऐ', au: 'औ', a: 'अ', i: 'इ', u: 'उ', e: 'ए', o: 'ओ' };

function wordToDevanagari(raw) {
  const w = raw.toLowerCase();
  if (DICT[w]) return DICT[w];
  let out = '', i = 0, prevCons = false;
  while (i < w.length) {
    // vowel?
    const two = w.slice(i, i + 2);
    const isVowel = 'aeiou'.includes(w[i]);
    if (isVowel) {
      const v = (two === 'aa' || two === 'ee' || two === 'oo' || two === 'ai' || two === 'au') ? two : w[i];
      if (prevCons) {
        // shabd ke aakhir ka 'a' aksar 'aa' bola jata hai (khela, bola, raza)
        if (v === 'a' && i === w.length - 1 && w.length > 2) out += 'ा';
        else out += VOWEL_SIGN[v];
      } else {
        out += VOWEL_FULL[v];
      }
      i += v.length; prevCons = false; continue;
    }
    // nasal before consonant -> anusvara (innings jaisi galti dict se bachegi)
    if ((w[i] === 'n' || w[i] === 'm') && i > 0 && i < w.length - 1 && !'aeiou'.includes(w[i + 1])
        && !(w[i] === 'n' && w[i + 1] === 'g')) {
      out += 'ं'; i++; prevCons = false; continue;
    }
    let c = null, clen = 0;
    for (const len of [3, 2, 1]) {
      const part = w.slice(i, i + len);
      if (CONS[part]) { c = CONS[part]; clen = len; break; }
    }
    if (!c) { i++; continue; }
    if (prevCons) out += '्';
    out += c;
    i += clen; prevCons = true;
  }
  return out || raw;
}

export function romanHindiToDevanagari(text) {
  let t = String(text || '');
  t = t.replace(/(\d+)\.(\d+)\s*over/g, (m, o, b) =>
    b === '0' ? `${o} over` : o === '0' ? `${b} ball` : `${o} over ${b} ball`);
  t = t.replace(/(\d+)\.(\d+)/g, '$1 point $2');       // 12.3 -> 12 point 3
  t = t.replace(/(\d+)\s*\/\s*(\d+)/g, '$1 par $2');   // 128/4 -> 128 par 4
  t = t.replace(/%/g, ' percent ');
  t = t.replace(/[₹]/g, ' rupaye ');
  t = t.replace(/[🎙️🔊🔇🏏⚾🏆⭐👑]/gu, ' ');
  return t.replace(/[A-Za-z]+/g, m => wordToDevanagari(m)).replace(/\s+/g, ' ').trim();
}

// ---------- Edge read-aloud awaaz ----------
const EDGE_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_VERSIONS = ['2-143.0.3650.75'];

// Edge read-aloud ka Sec-MS-GEC v2 token (bina iske server 403 deta hai)
const SHA_INIT = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
const SHA_STATE = [0xfd9fbea2, 0x91243ce7, 0xbe499094, 0xcd2e1e0a, 0x6c006f49, 0x4bd35ab, 0xfeb0a7e4, 0x3effbd2];
const SHA_SCHED = [0xeb24bf9e, 0x1558691f, 0xa0c09ee2, 0xcfa32ba, 0xa622ee8c, 0xd1dd9491, 0xc0dd25a0, 0xf9e70ab6, 0xf0c31573, 0x7058ce4e, 0x7188e606, 0xe5ab33, 0xd258b060, 0x72766564];
const SHA_K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0xfc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x6ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
const SHA_BLOCK_K = [...SHA_K.slice(0, 14), 0xc9dc06a7, ...SHA_K.slice(15)];
const CS64_COEF = [[0xe82e91b1, 0xb32700d0], [0x44de24c6, 0x88dff51d], [0x3beb65bc, 0x29514038],
  [0xc89c5933, 0xb328cbdf], [0x8d1ec211, 0xd405b4d5], [0x314ef5d5, 0x26e55f3c],
  [0xe92491b1, 0x607801c6], [0xf0a5b9d5, 0x82b2c1fb], [0x6064cf3, 0xfa51a3da],
  [0xda79fa60, 0x207cc464], [0xbed20560, 0x3c3c74f3], [0x89f9c9f8, 0xd2d14b61],
  [0x35fa38c6, 0xbb04a2c1], [0xcb49e3c6, 0xc5626167]];
const u32 = v => v >>> 0;
const rol16 = v => u32((v << 16) | (v >>> 16));
const sigma0 = v => u32((v >>> 7) ^ (v << 25) ^ (v >>> 18) ^ (v << 14) ^ (v >>> 3));
const sigma1 = v => u32((v >>> 17) ^ (v << 15) ^ (v >>> 19) ^ (v << 13) ^ (v >>> 10));
const rotr = (v, n) => u32((v >>> n) | (v << (32 - n)));

function shaRounds(state, words, firstRound = 0) {
  let [a, b, c, d, e, f, g, h] = state;
  const K = firstRound === 14 ? SHA_BLOCK_K : SHA_K;
  for (let i = firstRound; i < 64; i++) {
    const t1 = u32(h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + (g ^ (e & (f ^ g))) + K[i] + words[i]);
    const t2 = u32((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) | (c & (a | b))));
    h = g; g = f; f = e; e = u32(d + t1); d = c; c = b; b = a; a = u32(t1 + t2);
  }
  return [a, b, c, d, e, f, g, h];
}
function expandSchedule(words, firstWord = 16) {
  for (let i = firstWord; i < 64; i++) {
    words[i] = u32(sigma1(words[i - 2]) + words[i - 7] + sigma0(words[i - 15]) + words[i - 16]);
  }
  return words;
}
function shaInit(data) {
  const words = new Array(14).fill(0);
  words.push((data[0] << 16) | (data[1] << 8) | data[2]);
  words.push(u32((data[3] << 24) | (data[4] << 16) | (data[5] << 8) | data[6]));
  for (let i = 16; i < 30; i++) {
    let value = SHA_SCHED[i - 16];
    if (i - 2 >= 14) value += i === 16 ? (sigma1(words[i - 2]) ^ 0x000b92c0) : sigma1(words[i - 2]);
    if (i - 7 >= 14) value += words[i - 7];
    if (i - 15 >= 14) value += i === 29 ? (sigma0(words[i - 15]) ^ 0x059c0b80) : sigma0(words[i - 15]);
    words.push(u32(value));
  }
  words.push(u32(sigma1(words[28]) + words[23] + sigma0(words[15]) + words[14]
    + 0xc9dc06a7 - SHA_K[14]));
  expandSchedule(words, 31);
  const working = shaRounds(SHA_STATE, words, 14);
  return SHA_INIT.map((x, i) => u32(x + working[i]));
}
function shaDigest(data) {
  const length = 57 + data.length;
  const rest = [...data.slice(7), 0x80];
  while ((rest.length + 8) % 64 !== 0) rest.push(0);
  const bits = length * 8;
  for (let i = 7; i >= 0; i--) rest.push(Math.floor(bits / 2 ** (i * 8)) % 256);
  let state = shaInit(data);
  for (let off = 0; off < rest.length; off += 64) {
    const words = [];
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      words.push(u32((rest[j] << 24) | (rest[j + 1] << 16) | (rest[j + 2] << 8) | rest[j + 3]));
    }
    expandSchedule(words);
    const working = shaRounds(state, words);
    state = state.map((x, i) => u32(x + working[i]));
  }
  const out = new Uint8Array(32);
  state.forEach((v, i) => {
    out[i * 4] = v >>> 24; out[i * 4 + 1] = (v >>> 16) & 255;
    out[i * 4 + 2] = (v >>> 8) & 255; out[i * 4 + 3] = v & 255;
  });
  return out;
}
function cs64Digest(data, digest) {
  const le = (arr, off) => u32(arr[off] | (arr[off + 1] << 8) | (arr[off + 2] << 16) | (arr[off + 3] << 24));
  const keyA = u32(le(digest, 0) | 1), keyB = u32(le(digest, 4) | 1);
  const factors = [Math.imul(keyA, 0x82893933) >>> 0, Math.imul(keyB, 0x82893933) >>> 0];
  const terms = CS64_COEF.map(([coef], i) => Math.imul(coef, factors[i % 2]) >>> 0);
  const offsets = CS64_COEF.map(([, off]) => off);
  const padded = [0, ...data];
  while (padded.length % 4) padded.push(0);
  const words = [];
  for (let i = 0; i < padded.length; i += 4) words.push(le(padded, i));
  if (words.length % 2) words.push(0);
  words.forEach((word, index) => {
    let term = Math.imul(word, index % 2 === 0 ? keyA : keyB) >>> 0;
    let offset = Math.imul(rol16(word), index % 2 === 0 ? 0xef0569fb : 0xc31713db) >>> 0;
    if (index === 0) {
      term = u32(term + Math.imul(0xf2f90b1a, factors[0]));
      offset = u32(offset + 0x0b1a0000);
    }
    terms.push(term); offsets.push(offset);
  });
  let swapAcc = 0n, swapLast = 0n, state = 0, acc = 0n;
  for (let i = 0; i < terms.length; i += 2) {
    const x = terms[i], y = terms[i + 1];
    let t = rol16(u32(offsets[i] + x));
    let q = Math.imul(t, 0x76f50f34) >>> 0;
    swapAcc += BigInt(u32(Math.imul(rol16(q), 0xc3efea97) + q));
    t = rol16(u32(offsets[i + 1] + y));
    q = Math.imul(t, 0x1881ce3c) >>> 0;
    swapLast = BigInt(u32(Math.imul(rol16(q), 0x35bd1ec9) + q));
    swapAcc = (swapAcc + swapLast) & 0xffffffffn;
    state = Math.imul(state, keyA) >>> 0;
    state = u32(state + x);
    state = Math.imul(rol16(state), 0xcf98b111) >>> 0;
    state = Math.imul(rol16(state), 0x87085b9f) >>> 0;
    state = Math.imul(rol16(state), 0x12ceb96d) >>> 0;
    state = Math.imul(rol16(state), 0x257e1d83) >>> 0;
    acc += BigInt(state);
    t = u32(Math.imul(state, keyB) + y);
    t = Math.imul(rol16(t), 0xa27416f5) >>> 0;
    t = Math.imul(rol16(t), 0xd38396ff) >>> 0;
    state = Math.imul(rol16(Math.imul(rol16(t), 0x7c932b89) >>> 0), 0xbfa49f69) >>> 0;
    acc += BigInt(state);
  }
  return [Number((swapLast ^ BigInt(state)) & 0xffffffffn),
    Number((swapAcc ^ acc) & 0xffffffffn)];
}
export function secMsGecV2(unixSeconds = Date.now() / 1000) {
  let ticks = unixSeconds + 11644473600;
  ticks -= ticks % 300;
  ticks *= 1e7;
  const data = new TextEncoder().encode(`${Math.round(ticks)}${EDGE_TOKEN}`);
  const digest = shaDigest(data);
  const [w1, w2] = cs64Digest(data, digest);
  const leHex = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]
    .map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  const shaHex = [...digest].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `${leHex(w1)}${leHex(w2)}-${shaHex}`;
}

const xmlEsc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

async function edgeSynthesize(devText, voice, pitchHz, ratePct, volumePct, version, format, rich) {
  const gec = secMsGecV2();
  const url = 'https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1'
    + `?TrustedClientToken=${EDGE_TOKEN}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=${version}`;
  const resp = await fetch(url, {
    headers: {
      Upgrade: 'websocket',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
      Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      Pragma: 'no-cache',
      'Cache-Control': 'no-cache',
    },
  });
  const ws = resp.webSocket;
  if (!ws) throw new Error('awaaz server se jud nahi paya (' + resp.status + ')');
  ws.accept();
  const chunks = [];
  const pendingReads = [];
  const done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('awaaz banne mein der ho gayi')), 15000);
    ws.addEventListener('message', ev => {
      if (typeof ev.data === 'string') {
        if (ev.data.includes('Path:turn.end')) {
          clearTimeout(timer);
          Promise.all(pendingReads).then(resolve, reject);
        }
        return;
      }
      // Cloudflare par binary message Blob mein aata hai
      const read = (ev.data instanceof Blob ? ev.data.arrayBuffer() : Promise.resolve(ev.data))
        .then(ab => {
          const buf = new Uint8Array(ab);
          if (buf.length < 2) return;
          const headerLen = (buf[0] << 8) | buf[1];
          const header = new TextDecoder().decode(buf.slice(2, 2 + headerLen));
          if (header.includes('Path:audio')) chunks.push(buf.slice(2 + headerLen));
        });
      pendingReads.push(read);
    });
    ws.addEventListener('error', () => { clearTimeout(timer); reject(new Error('awaaz server error')); });
    ws.addEventListener('close', () => {
      clearTimeout(timer);
      Promise.all(pendingReads).then(() => {
        if (chunks.length) resolve(); else reject(new Error('awaaz server band ho gaya'));
      }, reject);
    });
  });
  ws.send('Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n'
    + JSON.stringify({ context: { synthesis: { audio: {
        metadataoptions: { sentenceBoundaryEnabled: 'false', wordBoundaryEnabled: 'false' },
        outputFormat: format } } } }));
  const pitch = (pitchHz >= 0 ? '+' : '') + pitchHz + 'Hz';
  const rate = (ratePct >= 0 ? '+' : '') + ratePct + '%';
  const volume = (volumePct >= 0 ? '+' : '') + volumePct + '%';
  // Natural thahraav: jumle ke baad halki saans, josh wale shabdon par zor —
  // shabd saaf sunai dein, awaaz robot jaisi na lage. Rich SSML na chale to
  // caller saada SSML dobara bhejta hai, commentary rukti nahi.
  let spoken = xmlEsc(devText);
  if (rich) {
    spoken = spoken
      .replace(/(चौका|छक्का|विकेट|हैट ट्रिक|शतक|अर्धशतक)/g, '<emphasis level="strong">$1</emphasis>')
      .replace(/!\s+/g, '! <break time="90ms"/> ')
      .replace(/\.\s+/g, '. <break time="70ms"/> ')
      .replace(/—\s*/g, '<break time="60ms"/> ');
  }
  if (!/[.!?।]$/.test(spoken.trim())) spoken = spoken.trim() + '.';
  const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='hi-IN'>`
    + `<voice name='${voice}'><prosody pitch='${pitch}' rate='${rate}' volume='${volume}'>${spoken}</prosody></voice></speak>`;
  ws.send(`X-RequestId:${crypto.randomUUID().replace(/-/g, '')}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n${ssml}`);
  try { await done; } finally { try { ws.close(); } catch { /* band ho chuka */ } }
  const total = chunks.reduce((n, c) => n + c.length, 0);
  if (!total) throw new Error('awaaz khaali aayi');
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

// Dono commentator ki tay awaaz:
// Affan Ansari = Madhur, bhaari aur saaf, raftaar sambhali hui.
// Mohammad Nafees = Affan jaisi hi natural awaaz, bas halka sa farq
// (pitch thoda neeche, raftaar thodi tez) taaki dono alag sunen. Dono mardana, natural
// Hindi. Josh wale pal par pitch/raftaar/volume teeno badhte hain, lekin
// itna nahi ki shabd katne lagein — clarity sabse pehle.
const VOICES = [
  // Jaanch mein Madhur 96kbitrate par saaf chali, Rehaan sirf 48kbitrate
  // par — isliye har awaaz ka wahi format pehle rakha hai jo chalta hai,
  // taaki nakam koshish mein samay barbaad na ho aur awaaz jaldi aaye.
  { voice: 'hi-IN-MadhurNeural', pitch: -4, rate: 3, volume: 8,
    formats: ['audio-24khz-96kbitrate-mono-mp3', 'audio-24khz-48kbitrate-mono-mp3'] },
  // Nafees bhi Affan jaisi hi natural insaani awaaz (Madhur) — bas pitch
  // halka sa neeche aur raftaar halki si tez, taaki dono alag sunen.
  // Zyada gehra karne se awaaz kharab/robot jaisi ho jati thi, woh nahi.
  { voice: 'hi-IN-MadhurNeural', pitch: -10, rate: 4, volume: 10,
    formats: ['audio-24khz-96kbitrate-mono-mp3', 'audio-24khz-48kbitrate-mono-mp3'] },
];
// Awaaz ki quality: sabse saaf bitrate pehle, na chale to kam bitrate
const AUDIO_FORMATS = ['audio-24khz-96kbitrate-mono-mp3', 'audio-24khz-48kbitrate-mono-mp3'];

export async function commentaryAudio(text, who, energy) {
  const devText = romanHindiToDevanagari(text).slice(0, 900);
  if (!devText) throw new Error('bolne ke liye kuch nahi hai');
  const base = VOICES[who === 1 ? 1 : 0];
  // Josh mein awaaz unchi aur dumdaar hogi, lekin raftaar train jaisi
  // tez kabhi nahi — asal commentator jaisi natural raftaar rahegi.
  const boost = energy === 'high' ? { pitch: 7, rate: 2, volume: 6 }
    : energy === 'medium' ? { pitch: 3, rate: 1, volume: 3 }
    : { pitch: 0, rate: 0, volume: 0 };
  const pitch = base.pitch + boost.pitch;
  const rate = Math.min(8, base.rate + boost.rate);
  const volume = Math.min(24, base.volume + boost.volume);
  let lastErr = null;
  // Pehle sabse achhi quality + rich SSML, phir saada SSML, phir kam
  // bitrate — jo pehle chal jaye wahi, commentary kabhi ruke nahi
  for (const format of (base.formats || AUDIO_FORMATS)) {
    for (const rich of [true, false]) {
      try {
        return { audio: await edgeSynthesize(devText, base.voice, pitch, rate, volume,
          EDGE_VERSIONS[0], format, rich), voice: base.voice };
      } catch (e) { lastErr = e; }
    }
  }
  // Dusri awaaz na mile to Madhur hi gehri pitch par (commentary ruke nahi)
  if (base.voice !== 'hi-IN-MadhurNeural') {
    return { audio: await edgeSynthesize(devText, 'hi-IN-MadhurNeural', pitch - 6, rate,
      volume, EDGE_VERSIONS[0], AUDIO_FORMATS[1], false), voice: 'hi-IN-MadhurNeural' };
  }
  throw lastErr || new Error('awaaz nahi bani');
}
