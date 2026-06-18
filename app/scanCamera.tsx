

import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator,
  StyleSheet, Image, Dimensions, PanResponder, Animated, Modal, FlatList,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import * as ImageManipulator from 'expo-image-manipulator';
import CustomButton from '@/components/CustomButton';
import { colors, fonts } from '@/constants/colors';
import { supabase } from '@/supabase';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const MY_EMAIL = process.env.EXPO_PUBLIC_TRANSLATION_EMAIL ?? '';

const HEADER_HEIGHT = 52;
const MIN_FRAME_SIZE = 50;
const BOTTOM_CONTROLS_HEIGHT = 120;


const TEST_SAMPLES = [
  {
    lang: 'Arabic', flag: '🇸🇦',
    text: 'المكونات: دقيق القمح، سكر، زيت نباتي، مسحوق الكاكاو، ملح، بيكنغ باودر، نكهة اصطناعية، مسحوق الحليب، نشا الذرة، ليسيثين الصويا، فيتامين د، كربونات الكالسيوم، حديد، زنك، حمض الفوليك، ريبوفلافين',
  },
  {
    lang: 'Urdu', flag: '🇵🇰',
    text: 'اجزاء: گندم کا آٹا، چینی، نباتاتی تیل، کوکو پاؤڈر، نمک، بیکنگ پاؤڈر، مصنوعی ذائقہ، دودھ کا پاؤڈر، مکئی کا نشاستہ، لیسیتھن، وٹامن ڈی، کیلشیم کاربونیٹ، آئرن، زنک، فولک ایسڈ، رائبوفلیوین',
  },
  {
    lang: 'Persian (Farsi)', flag: '🇮🇷',
    text: 'مواد: آرد گندم، شکر، روغن نباتی، پودر کاکائو، نمک، جوش شیرین، طعم مصنوعی، شیر خشک، نشاسته ذرت، لسیتین سویا، ویتامین دی، کربنات کلسیم، آهن، روی، اسید فولیک',
  },
  {
    lang: 'Hindi', flag: '🇮🇳',
    text: 'सामग्री: गेहूं का आटा, चीनी, वनस्पति तेल, कोको पाउडर, नमक, बेकिंग पाउडर, कृत्रिम स्वाद, दूध पाउडर, मकई स्टार्च, सोया लेसिथिन, विटामिन डी, कैल्शियम कार्बोनेट, आयरन, जिंक, फोलिक एसिड',
  },
  {
    lang: 'Bengali', flag: '🇧🇩',
    text: 'উপাদান: গমের আটা, চিনি, উদ্ভিজ্জ তেল, কোকো পাউডার, লবণ, বেকিং পাউডার, কৃত্রিম সুগন্ধি, দুধের গুঁড়া, ভুট্টার স্টার্চ, সয়া লেসিথিন, ভিটামিন ডি, ক্যালসিয়াম কার্বোনেট, আয়রন, জিঙ্ক',
  },
  {
    lang: 'Tamil', flag: '🇱🇰',
    text: 'பொருட்கள்: கோதுமை மாவு, சர்க்கரை, தாவர எண்ணெய், கோகோ தூள், உப்பு, பேக்கிங் பவுடர், செயற்கை சுவையூட்டி, பால் தூள், சோள மாவு, சோயா லெசிதின், வைட்டமின் டி, கால்சியம் கார்பனேட்',
  },
  {
    lang: 'Telugu', flag: '🇮🇳',
    text: 'పదార్థాలు: గోధుమ పిండి, చక్కెర, కూరగాయల నూనె, కోకో పొడి, ఉప్పు, బేకింగ్ పౌడర్, కృత్రిమ సుగంధం, పాల పొడి, మొక్కజొన్న పిండి, సోయా లెసిథిన్, విటమిన్ డి, కాల్షియం కార్బోనేట్',
  },
  {
    lang: 'Gujarati', flag: '🇮🇳',
    text: 'ઘટકો: ઘઉંનો લોટ, ખાંડ, વનસ્પતિ તેલ, કોકો પાઉડર, મીઠું, બેકિંગ પાઉડર, કૃત્રિમ સ્વાદ, દૂધ પાઉડર, મકાઈ સ્ટાર્ચ, સોયા લેસિથિન, વિટામિન ડી, કેલ્શિયમ કાર્બોનેટ',
  },
  {
    lang: 'Chinese', flag: '🇨🇳',
    text: '配料：小麦粉、糖、植物油、可可粉、盐、泡打粉、人工香料、奶粉、玉米淀粉、大豆卵磷脂、维生素D、碳酸钙、铁、锌、叶酸、核黄素、烟酸、硫胺素、钾、镁',
  },
  {
    lang: 'Japanese', flag: '🇯🇵',
    text: '成分：小麦粉、砂糖、植物油、ココアパウダー、塩、ベーキングパウダー、人工香料、粉乳、コーンスターチ、大豆レシチン、ビタミンD、炭酸カルシウム、鉄、亜鉛、葉酸',
  },
  {
    lang: 'Korean', flag: '🇰🇷',
    text: '성분: 밀가루, 설탕, 식물성 기름, 코코아 분말, 소금, 베이킹 파우더, 인공 향료, 분유, 옥수수 전분, 대두 레시틴, 비타민 D, 탄산칼슘, 철분, 아연, 엽산',
  },
  {
    lang: 'Russian', flag: '🇷🇺',
    text: 'Состав: пшеничная мука, сахар, растительное масло, порошок какао, соль, разрыхлитель, искусственный ароматизатор, сухое молоко, кукурузный крахмал, соевый лецитин, витамин Д, карбонат кальция, железо, цинк',
  },
  {
    lang: 'Ukrainian', flag: '🇺🇦',
    text: 'Склад: пшеничне борошно, цукор, рослинна олія, порошок какао, сіль, розпушувач, штучний ароматизатор, сухе молоко, кукурудзяний крохмаль, соєвий лецитин, вітамін Д, карбонат кальцію, залізо, цинк',
  },
  {
    lang: 'Bulgarian', flag: '🇧🇬',
    text: 'Съставки: пшенично брашно, захар, растително масло, какао на прах, сол, набухватели, изкуствен аромат, сухо мляко, царевично нишесте, соев лецитин, витамин Д, калциев карбонат, желязо, цинк',
  },
  {
    lang: 'French', flag: '🇫🇷',
    text: 'Ingrédients: farine de blé, sucre, huile végétale, poudre de cacao, sel, levure chimique, arôme artificiel, lait en poudre, amidon de maïs, lécithine de soja, vitamine D, carbonate de calcium, fer, zinc, acide folique, riboflavine, niacine',
  },
  {
    lang: 'German', flag: '🇩🇪',
    text: 'Zutaten: Weizenmehl, Zucker, pflanzliches Öl, Kakaopulver, Salz, Backpulver, künstliches Aroma, Milchpulver, Maisstärke, Sojalecithin, Vitamin D, Calciumcarbonat, Eisen, Zink, Folsäure, Riboflavin, Niacin',
  },
  {
    lang: 'Spanish', flag: '🇪🇸',
    text: 'Ingredientes: harina de trigo, azúcar, aceite vegetal, cacao en polvo, sal, levadura química, aroma artificial, leche en polvo, almidón de maíz, lecitina de soja, vitamina D, carbonato de calcio, hierro, zinc, ácido fólico',
  },
  {
    lang: 'Italian', flag: '🇮🇹',
    text: 'Ingredienti: farina di frumento, zucchero, olio vegetale, cacao in polvere, sale, lievito chimico, aroma artificiale, latte in polvere, amido di mais, lecitina di soia, vitamina D, carbonato di calcio, ferro, zinco, acido folico',
  },
  {
    lang: 'Portuguese', flag: '🇵🇹',
    text: 'Ingredientes: farinha de trigo, açúcar, óleo vegetal, cacau em pó, sal, fermento químico, aroma artificial, leite em pó, amido de milho, lecitina de soja, vitamina D, carbonato de cálcio, ferro, zinco, ácido fólico',
  },
  {
    lang: 'Dutch', flag: '🇳🇱',
    text: 'Ingrediënten: tarwebloem, suiker, plantaardige olie, cacaopoeder, zout, bakpoeder, kunstmatig aroma, melkpoeder, maïszetmeel, sojalecithine, vitamine D, calciumcarbonaat, ijzer, zink, foliumzuur, riboflavine',
  },
  {
    lang: 'Polish', flag: '🇵🇱',
    text: 'Składniki: mąka pszenna, cukier, olej roślinny, proszek kakaowy, sól, proszek do pieczenia, sztuczny aromat, mleko w proszku, skrobia kukurydziana, lecytyna sojowa, witamina D, węglan wapnia, żelazo, cynk, kwas foliowy',
  },
  {
    lang: 'Turkish', flag: '🇹🇷',
    text: 'İçindekiler: buğday unu, şeker, bitkisel yağ, kakao tozu, tuz, kabartma tozu, yapay aroma, süt tozu, mısır nişastası, soya lesitini, D vitamini, kalsiyum karbonat, demir, çinko, folik asit, riboflavin',
  },
  {
    lang: 'Greek', flag: '🇬🇷',
    text: 'Συστατικά: αλεύρι σίτου, ζάχαρη, φυτικό έλαιο, κακάο σε σκόνη, αλάτι, μπέικιν πάουντερ, τεχνητό άρωμα, αποξηραμένο γάλα, άμυλο καλαμποκιού, λεκιθίνη σόγιας, βιταμίνη D, ανθρακικό ασβέστιο',
  },
  {
    lang: 'Hebrew', flag: '🇮🇱',
    text: 'מרכיבים: קמח חיטה, סוכר, שמן צמחי, אבקת קקאו, מלח, אבקת אפייה, תמצית וניל מלאכותית, חלב אבקה, עמילן תירס, לציטין סויה, ויטמין D, סידן קרבונט, ברזל, אבץ, חומצה פולית',
  },
  {
    lang: 'Thai', flag: '🇹🇭',
    text: 'ส่วนผสม: แป้งสาลี, น้ำตาล, น้ำมันพืช, ผงโกโก้, เกลือ, ผงฟู, กลิ่นวานิลลาสังเคราะห์, นมผง, แป้งข้าวโพด, เลซิตินถั่วเหลือง, วิตามินดี, แคลเซียมคาร์บอเนต, เหล็ก, สังกะสี',
  },
  {
    lang: 'Vietnamese', flag: '🇻🇳',
    text: 'Thành phần: bột mì, đường, dầu thực vật, bột ca cao, muối, bột nở, hương liệu nhân tạo, sữa bột, tinh bột ngô, lecithin đậu nành, vitamin D, canxi cacbonat, sắt, kẽm, axit folic',
  },
  {
    lang: 'Indonesian', flag: '🇮🇩',
    text: 'Bahan-bahan: tepung terigu, gula, minyak nabati, bubuk kakao, garam, baking powder, perisa buatan, susu bubuk, pati jagung, lesitin kedelai, vitamin D, kalsium karbonat, zat besi, seng, asam folat, riboflavin',
  },
  {
    lang: 'Malay', flag: '🇲🇾',
    text: 'Bahan-bahan: tepung gandum, gula, minyak sayuran, serbuk koko, garam, baking powder, perisa tiruan, susu tepung, kanji jagung, lesitin kacang soya, vitamin D, kalsium karbonat, zat besi, zink, asid folik, riboflavin',
  },
  {
    lang: 'Amharic', flag: '🇪🇹',
    text: 'ንጥረ ነገሮች: የስንዴ ዱቄት, ስኳር, የእፅዋት ዘይት, ኮኮዋ ዱቄት, ጨው, ቤኪንግ ፓውደር, ሰው ሰራሽ ጣዕም, የወተት ዱቄት, የበቆሎ ስታርች, የሶያ ሌሲቲን, ቫይታሚን ዲ, ካልሲየም ካርቦኔት, ብረት',
  },
  {
    lang: 'Georgian', flag: '🇬🇪',
    text: 'შემადგენლობა: ხორბლის ფქვილი, შაქარი, მცენარეული ზეთი, კაკაოს ფხვნილი, მარილი, გამაფხვიერებელი, ხელოვნური არომატი, რძის ფხვნილი, სიმინდის სახამებელი, სოიოს ლეციტინი, ვიტამინი D',
  },
  {
    lang: 'Swahili', flag: '🇰🇪',
    text: 'Viungo: unga wa ngano, sukari, mafuta ya mboga, poda ya kakao, chumvi, hamira, ladha bandia, maziwa ya unga, wanga wa mahindi, lecithin ya soya, vitamini D, kalsiamu kabonati, chuma, zinki, asidi ya foliki',
  },
  {
    lang: 'English', flag: '🇬🇧',
    text: 'Ingredients: wheat flour, sugar, vegetable oil, cocoa powder, salt, baking powder, artificial flavour, milk powder, corn starch, soya lecithin, vitamin D, calcium carbonate, iron, zinc, folic acid, riboflavin, niacin',
  },
];

const LANGUAGE_MAP: Record<string, { myMemoryCode: string; label: string }> = {
  en: { myMemoryCode: 'en', label: 'English' },
  ar: { myMemoryCode: 'ar', label: 'Arabic' },
  fr: { myMemoryCode: 'fr', label: 'French' },
  de: { myMemoryCode: 'de', label: 'German' },
  es: { myMemoryCode: 'es', label: 'Spanish' },
  zh: { myMemoryCode: 'zh', label: 'Chinese' },
  ja: { myMemoryCode: 'ja', label: 'Japanese' },
  ko: { myMemoryCode: 'ko', label: 'Korean' },
  hi: { myMemoryCode: 'hi', label: 'Hindi' },
  ur: { myMemoryCode: 'ur', label: 'Urdu' },
  it: { myMemoryCode: 'it', label: 'Italian' },
  pt: { myMemoryCode: 'pt', label: 'Portuguese' },
  ru: { myMemoryCode: 'ru', label: 'Russian' },
  tr: { myMemoryCode: 'tr', label: 'Turkish' },
  nl: { myMemoryCode: 'nl', label: 'Dutch' },
  pl: { myMemoryCode: 'pl', label: 'Polish' },
  sv: { myMemoryCode: 'sv', label: 'Swedish' },
  da: { myMemoryCode: 'da', label: 'Danish' },
  fi: { myMemoryCode: 'fi', label: 'Finnish' },
  nb: { myMemoryCode: 'no', label: 'Norwegian' },
  cs: { myMemoryCode: 'cs', label: 'Czech' },
  sk: { myMemoryCode: 'sk', label: 'Slovak' },
  hu: { myMemoryCode: 'hu', label: 'Hungarian' },
  ro: { myMemoryCode: 'ro', label: 'Romanian' },
  bg: { myMemoryCode: 'bg', label: 'Bulgarian' },
  hr: { myMemoryCode: 'hr', label: 'Croatian' },
  sr: { myMemoryCode: 'sr', label: 'Serbian' },
  uk: { myMemoryCode: 'uk', label: 'Ukrainian' },
  el: { myMemoryCode: 'el', label: 'Greek' },
  he: { myMemoryCode: 'he', label: 'Hebrew' },
  fa: { myMemoryCode: 'fa', label: 'Persian' },
  th: { myMemoryCode: 'th', label: 'Thai' },
  vi: { myMemoryCode: 'vi', label: 'Vietnamese' },
  id: { myMemoryCode: 'id', label: 'Indonesian' },
  ms: { myMemoryCode: 'ms', label: 'Malay' },
  tl: { myMemoryCode: 'tl', label: 'Filipino' },
  bn: { myMemoryCode: 'bn', label: 'Bengali' },
  ta: { myMemoryCode: 'ta', label: 'Tamil' },
  te: { myMemoryCode: 'te', label: 'Telugu' },
  ml: { myMemoryCode: 'ml', label: 'Malayalam' },
  kn: { myMemoryCode: 'kn', label: 'Kannada' },
  mr: { myMemoryCode: 'mr', label: 'Marathi' },
  gu: { myMemoryCode: 'gu', label: 'Gujarati' },
  pa: { myMemoryCode: 'pa', label: 'Punjabi' },
  ne: { myMemoryCode: 'ne', label: 'Nepali' },
  si: { myMemoryCode: 'si', label: 'Sinhala' },
  my: { myMemoryCode: 'my', label: 'Burmese' },
  km: { myMemoryCode: 'km', label: 'Khmer' },
  lo: { myMemoryCode: 'lo', label: 'Lao' },
  ka: { myMemoryCode: 'ka', label: 'Georgian' },
  am: { myMemoryCode: 'am', label: 'Amharic' },
  sw: { myMemoryCode: 'sw', label: 'Swahili' },
  yo: { myMemoryCode: 'yo', label: 'Yoruba' },
  ig: { myMemoryCode: 'ig', label: 'Igbo' },
  ha: { myMemoryCode: 'ha', label: 'Hausa' },
  zu: { myMemoryCode: 'zu', label: 'Zulu' },
  af: { myMemoryCode: 'af', label: 'Afrikaans' },
  sq: { myMemoryCode: 'sq', label: 'Albanian' },
  hy: { myMemoryCode: 'hy', label: 'Armenian' },
  az: { myMemoryCode: 'az', label: 'Azerbaijani' },
  be: { myMemoryCode: 'be', label: 'Belarusian' },
  ca: { myMemoryCode: 'ca', label: 'Catalan' },
  et: { myMemoryCode: 'et', label: 'Estonian' },
  lv: { myMemoryCode: 'lv', label: 'Latvian' },
  lt: { myMemoryCode: 'lt', label: 'Lithuanian' },
  mk: { myMemoryCode: 'mk', label: 'Macedonian' },
  mn: { myMemoryCode: 'mn', label: 'Mongolian' },
  uz: { myMemoryCode: 'uz', label: 'Uzbek' },
  kk: { myMemoryCode: 'kk', label: 'Kazakh' },
  mt: { myMemoryCode: 'mt', label: 'Maltese' },
  cy: { myMemoryCode: 'cy', label: 'Welsh' },
  ga: { myMemoryCode: 'ga', label: 'Irish' },
  so: { myMemoryCode: 'so', label: 'Somali' },
  ku: { myMemoryCode: 'ku', label: 'Kurdish' },
  ps: { myMemoryCode: 'ps', label: 'Pashto' },
  ug: { myMemoryCode: 'ug', label: 'Uyghur' },
};

const MYMEMORY_LOCALE_MAP: Record<string, string> = {
  ar: 'ar-SA',
  ur: 'ur-PK',
  fa: 'fa-IR',
  hi: 'hi-IN',
  bn: 'bn-BD',
  pa: 'pa-PK',
  ps: 'ps-AF',
};

const FRANC_TO_ISO1: Record<string, string> = {
  eng: 'en', ara: 'ar', fra: 'fr', deu: 'de', spa: 'es',
  zho: 'zh', cmn: 'zh', jpn: 'ja', kor: 'ko', hin: 'hi',
  urd: 'ur', ita: 'it', por: 'pt', rus: 'ru', tur: 'tr',
  nld: 'nl', pol: 'pl', swe: 'sv', dan: 'da', fin: 'fi',
  nob: 'nb', ces: 'cs', slk: 'sk', hun: 'hu', ron: 'ro',
  bul: 'bg', hrv: 'hr', srp: 'sr', ukr: 'uk', ell: 'el',
  heb: 'he', fas: 'fa', tha: 'th', vie: 'vi', ind: 'id',
  msa: 'ms', tgl: 'tl', ben: 'bn', tam: 'ta', tel: 'te',
  mal: 'ml', kan: 'kn', mar: 'mr', guj: 'gu', pan: 'pa',
  nep: 'ne', sin: 'si', mya: 'my', khm: 'km', lao: 'lo',
  kat: 'ka', amh: 'am', swa: 'sw', yor: 'yo', ibo: 'ig',
  hau: 'ha', zul: 'zu', afr: 'af', sqi: 'sq', hye: 'hy',
  aze: 'az', bel: 'be', cat: 'ca', est: 'et',
  lav: 'lv', lit: 'lt', mkd: 'mk', mon: 'mn', uzb: 'uz',
  kaz: 'kk', mlt: 'mt', cym: 'cy', gle: 'ga',
  som: 'so', kur: 'ku', pus: 'ps', uig: 'ug',
  swh: 'sw', zsm: 'ms',
  lin: 'ln', nya: 'ny', mlg: 'mg', hat: 'ht', lat: 'la',
  jav: 'jv', sun: 'su', tso: 'ts', sot: 'st', tsn: 'tn',
  ssw: 'ss', xho: 'xh', run: 'rn', kin: 'rw', lug: 'lg',
  orm: 'om', tir: 'ti', bod: 'bo', bre: 'br', grn: 'gn',
  mri: 'mi', smo: 'sm',
};



const ENGLISH_UNIQUE_WORDS: string[] = [
  'ingredients', 'contains',
  'wheat flour', 'corn starch', 'cornstarch', 'baking powder', 'baking soda',
  'vegetable oil', 'soybean', 'sunflower oil', 'canola oil', 'palm oil',
  'whole grain', 'whole wheat', 'enriched flour', 'bleached flour',
  'modified starch', 'modified corn starch',
  'flavour', 'flavor', 'colour', 'color', 'fibre', 'fiber',
  'thiamine', 'folate', 'niacin equivalent',
  'mono', 'diglycerides', 'monoglycerides',
  'maltodextrin', 'xanthan gum', 'guar gum',
  'high fructose', 'corn syrup', 'invert sugar',
  'artificial flavour', 'natural flavour',
  'artificial flavor', 'natural flavor',
  'skim milk', 'whole milk', 'nonfat milk', 'buttermilk',
  'cocoa butter', 'cocoa powder', 'milk chocolate',
  'sea salt', 'kosher salt',
  'gelatin', 'pectin',
  'ascorbic acid', 'citric acid', 'lactic acid', 'acetic acid',
  'potassium', 'magnesium', 'phosphate',
];

const LANG_KEYWORD_MAP: Record<string, string[]> = {
  fr: [
    'farine', 'sucre', 'huile', 'sel', 'lait', 'ingrédients', 'amidon',
    'arôme', 'levure', 'beurre', 'colorant', 'émulsifiant', 'conservateur',
    'lécithine', 'poudre de cacao', 'farine de blé', 'huile végétale', 'lait en poudre',
  ],
  es: [
    'harina', 'azúcar', 'aceite', 'sal', 'leche', 'ingredientes', 'almidón',
    'aroma', 'levadura', 'mantequilla', 'colorante', 'emulsionante', 'conservador',
    'lecitina', 'harina de trigo', 'aceite vegetal', 'leche en polvo',
  ],
  pt: [
    'farinha', 'açúcar', 'óleo', 'sal', 'leite', 'ingredientes', 'amido',
    'aroma', 'fermento', 'manteiga', 'corante', 'emulsificante', 'conservante',
    'lecitina', 'farinha de trigo', 'óleo vegetal', 'leite em pó',
  ],
  it: [
    'farina', 'zucchero', 'olio', 'sale', 'latte', 'ingredienti', 'amido',
    'aroma', 'lievito', 'burro', 'colorante', 'emulsionante', 'conservante',
    'lecitina', 'farina di frumento', 'olio vegetale', 'latte in polvere',
  ],
  ro: [
    'făină', 'zahăr', 'ulei', 'sare', 'lapte', 'ingrediente', 'amidon',
    'aromă', 'drojdie', 'unt', 'colorant', 'emulsificator', 'conservant',
    'lecitină', 'făină de grâu', 'ulei vegetal', 'lapte praf',
  ],
  de: [
    'weizenmehl', 'zucker', 'pflanzliches', 'kakaopulver', 'maisstärke',
    'sojalecithin', 'folsäure', 'zutaten', 'salz', 'milchpulver',
    'backpulver', 'emulgator', 'stabilisator', 'konservierungsstoff',
    'pflanzliches öl', 'vollmilchpulver',
  ],
  nl: [
    'tarwebloem', 'suiker', 'plantaardige', 'cacaopoeder', 'maïszetmeel',
    'sojalecithine', 'foliumzuur', 'ingrediënten', 'zout', 'melkpoeder',
    'bakpoeder', 'emulgator', 'conserveermiddel', 'plantaardige olie',
  ],
  sv: [
    'vetemjöl', 'socker', 'vegetabilisk', 'kakaopulver', 'majsstärkelse',
    'ingredienser', 'mjölkpulver', 'bakpulver', 'emulgeringsmedel', 'vegetabilisk olja',
  ],
  da: [
    'hvedemel', 'sukker', 'vegetabilsk', 'kakaopulver', 'majsstivelse',
    'ingredienser', 'mælkepulver', 'bagepulver', 'emulgator', 'vegetabilsk olie',
  ],
  nb: [
    'hvetemel', 'sukker', 'vegetabilsk', 'kakaopulver', 'maisstivelse',
    'ingredienser', 'melkepulver', 'bakepulver', 'emulgator', 'vegetabilsk olje',
  ],
  pl: [
    'mąka', 'cukier', 'olej', 'sól', 'mleko', 'składniki', 'skrobia',
    'aromat', 'masło', 'barwnik', 'emulgator', 'konserwant', 'lecytyna',
    'kwas foliowy', 'mąka pszenna', 'olej roślinny', 'mleko w proszku',
  ],
  cs: [
    'mouka', 'cukr', 'olej', 'sůl', 'mléko', 'složení', 'škrob',
    'máslo', 'barvivo', 'emulgátor', 'konzervant', 'lecitin',
    'kyselina listová', 'pšeničná mouka', 'rostlinný olej',
  ],
  sk: [
    'múka', 'cukor', 'olej', 'soľ', 'mlieko', 'zloženie', 'škrob',
    'maslo', 'farbivo', 'emulgátor', 'konzervant', 'lecitín',
    'pšeničná múka', 'rastlinný olej',
  ],
  hu: [
    'liszt', 'cukor', 'olaj', 'só', 'tej', 'összetevők', 'keményítő',
    'vaj', 'ételfesték', 'emulgeálószer', 'tartósítószer',
    'búzaliszt', 'növényi olaj', 'tejpor',
  ],
  hr: [
    'brašno', 'šećer', 'ulje', 'sol', 'mlijeko', 'sastojci', 'škrob',
    'maslac', 'boja', 'emulgator', 'konzervans', 'lecitin',
    'pšenično brašno', 'biljno ulje',
  ],
  fi: [
    'vehnäjauho', 'sokeri', 'kasvisöljy', 'kaakaojauhe', 'maissitärkkelys',
    'ainesosat', 'maitojauhe', 'leivinjauhe', 'emulgointiaine',
    'kasvirasvat', 'rasvaton maitojauhe',
  ],
  et: [
    'nisujahu', 'suhkur', 'taimeõli', 'kakaopulber', 'maisitärklis',
    'koostisained', 'piimapulber', 'küpsetuspulber', 'emulgaator',
  ],
  tr: [
    'buğday', 'şeker', 'bitkisel', 'nişasta', 'lesitin', 'folik',
    'içindekiler', 'kabartma tozu', 'yapay aroma', 'buğday unu', 'bitkisel yağ', 'süt tozu',
  ],
  el: [
    'αλεύρι', 'ζάχαρη', 'έλαιο', 'αλάτι', 'γάλα', 'συστατικά', 'άμυλο',
    'βούτυρο', 'χρωστική', 'γαλακτωματοποιητής', 'συντηρητικό', 'λεκιθίνη',
    'αλεύρι σίτου', 'φυτικό έλαιο',
  ],
  af: [
    'meel', 'suiker', 'olie', 'sout', 'melk', 'bestanddele', 'stysel',
    'bakpoeier', 'botter', 'koringmeel', 'plantaardige olie',
  ],
  id: [
    'tepung terigu', 'minyak nabati', 'bubuk kakao', 'pati jagung',
    'lesitin kedelai', 'asam folat', 'bahan-bahan', 'susu bubuk', 'tepung maizena',
  ],
  ms: [
    'tepung gandum', 'minyak sayuran', 'serbuk koko', 'kanji jagung',
    'asid folik', 'bahan-bahan', 'susu tepung', 'tepung jagung',
  ],
  tl: [
    'harina', 'asukal', 'mantika', 'asin', 'gatas', 'sangkap',
    'almirol', 'pampalasa', 'lebadura', 'mantikilya',
  ],
  vi: [
    'bột mì', 'đường', 'thành phần', 'tinh bột', 'hương liệu',
    'dầu thực vật', 'sữa bột', 'bột ca cao',
  ],
  sw: [
    'unga', 'sukari', 'mafuta', 'chumvi', 'maziwa', 'viungo',
    'wanga', 'ladha', 'hamira', 'unga wa ngano', 'mafuta ya mboga',
  ],
};


const cleanOcrText = (raw: string): string => {
  let t = raw;

 
  t = t.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

 
  t = t.replace(/[\u200B\u200C\u200D\uFEFF\u00AD]/g, '');


  const hasArabicScript = /[\u0600-\u06FF]/.test(t);
  const hasDevanagari   = /[\u0900-\u097F]/.test(t);
  const hasCJK          = /[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/.test(t);
  const hasCyrillic     = /[\u0400-\u04FF]/.test(t);

  if (hasArabicScript) {
  
    t = t.replace(/(?<=[\u0600-\u06FF\s])[A-Za-z]{1,2}(?=[\u0600-\u06FF\s])/g, ' ');
    t = t.replace(/[|\\/_~`^]/g, ' ');
    t = t.replace(/[ \t]+/g, ' ');
    t = t.replace(/\n{2,}/g, '\n');
  } else if (hasDevanagari) {
    t = t.replace(/[|\\/_~`^]/g, ' ');
    t = t.replace(/[ \t]+/g, ' ');
  } else if (hasCJK) {
    t = t.replace(/[A-Za-z]/g, '');
    t = t.replace(/[ \t]+/g, ' ');
  } else if (hasCyrillic) {
    t = t.replace(/[|\\/_~`^]/g, ' ');
    t = t.replace(/[ \t]+/g, ' ');
  } else {
    t = t.replace(/[ \t]+/g, ' ');
    t = t.replace(/\n{2,}/g, '\n');
  }

  return t.trim();
};


const detectScriptLanguage = (text: string): string | null => {
  if (/[\u0600-\u06FF]/.test(text)) {
   
    const urduExclusive    = (text.match(/[ںڈڑٹھے]/gu) || []).length;
    const persianExclusive = (text.match(/[پچژگ]/gu) || []).length;
  
    const strongUrdu       = (text.match(/[ںڈڑٹ]/gu) || []).length;

  
    if (strongUrdu >= 2) return 'ur';
    if (urduExclusive >= 3) return 'ur';
   
    if (persianExclusive >= 3 && strongUrdu === 0 && urduExclusive === 0) return 'fa';
   
    if (strongUrdu >= 1 && persianExclusive > 0) return 'ur';
  
    return 'ar';
  }

 
  if (/[\u0900-\u097F]/.test(text)) {
    const marathiMarkers = (text.match(/[ळॲ]/gu) || []).length;
    return marathiMarkers > 2 ? 'mr' : 'hi';
  }


  if (/[\u4E00-\u9FFF]/.test(text)) {
    if (/[\u3040-\u30FF]/.test(text)) return 'ja';
    if (/[\uAC00-\uD7AF]/.test(text)) return 'ko';
    return 'zh';
  }
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko';
  if (/[\u3040-\u30FF]/.test(text)) return 'ja';


  if (/[\u0400-\u04FF]/.test(text)) {
    if (/[їє]/.test(text)) return 'uk';
    if (/[ў]/.test(text)) return 'be';
    if (/[і]/.test(text)) return 'uk';
    if (/[ыё]/.test(text)) return 'ru';
    if (/ъ/.test(text) && !/ь/.test(text)) return 'bg';
    return 'ru';
  }

  // Other unique scripts
  if (/[\u0370-\u03FF]/.test(text)) return 'el';
  if (/[\u0590-\u05FF]/.test(text)) return 'he';
  if (/[\u0E00-\u0E7F]/.test(text)) return 'th';
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';
  if (/[\u0D00-\u0D7F]/.test(text)) return 'ml';
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu';
  if (/[\u0A00-\u0A7F]/.test(text)) return 'pa';
  if (/[\u0D80-\u0DFF]/.test(text)) return 'si';
  if (/[\u1000-\u109F]/.test(text)) return 'my';
  if (/[\u1780-\u17FF]/.test(text)) return 'km';
  if (/[\u10A0-\u10FF]/.test(text)) return 'ka';
  if (/[\u0530-\u058F]/.test(text)) return 'hy';
  if (/[\u1200-\u137F]/.test(text)) return 'am';
  return null;
};

const computeAllLangScores = (lowerText: string): Record<string, number> => {
  const scores: Record<string, number> = {};
  for (const [lang, keywords] of Object.entries(LANG_KEYWORD_MAP)) {
    scores[lang] = keywords.filter(w => lowerText.includes(w)).length;
  }
  return scores;
};

const getBestLangScore = (scores: Record<string, number>): { lang: string; score: number } => {
  let best = { lang: 'unknown', score: 0 };
  for (const [lang, score] of Object.entries(scores)) {
    if (score > best.score) best = { lang, score };
  }
  return best;
};

const resolveLatinLanguage = (francResult: string, lowerText: string): string => {
  const enScore = ENGLISH_UNIQUE_WORDS.filter(w => lowerText.includes(w)).length;
  const allScores = computeAllLangScores(lowerText);
  const best = getBestLangScore(allScores);

  console.log(`🔢 enScore=${enScore}, best=${best.lang}(${best.score}), franc=${francResult}`);

  if (enScore >= 2 && enScore >= best.score) return 'en';
  if (best.score >= 3) return best.lang;

  if (francResult === 'de' || francResult === 'nl') {
    const nl = allScores['nl'] ?? 0, de = allScores['de'] ?? 0;
    if (nl > de) return 'nl'; if (de > nl) return 'de'; return francResult;
  }
  if (francResult === 'es' || francResult === 'pt' || francResult === 'it') {
    const es = allScores['es'] ?? 0, pt = allScores['pt'] ?? 0, it = allScores['it'] ?? 0;
    const max = Math.max(es, pt, it);
    if (max > 0) { if (it === max) return 'it'; if (pt === max) return 'pt'; return 'es'; }
    return francResult;
  }
  if (francResult === 'id' || francResult === 'ms') {
    const ms = allScores['ms'] ?? 0, id = allScores['id'] ?? 0;
    if (ms > id) return 'ms'; if (id > ms) return 'id'; return francResult;
  }
  if (francResult === 'sv' || francResult === 'da' || francResult === 'nb') {
    const sv = allScores['sv'] ?? 0, da = allScores['da'] ?? 0, nb = allScores['nb'] ?? 0;
    const max = Math.max(sv, da, nb);
    if (max > 0) { if (sv === max) return 'sv'; if (da === max) return 'da'; return 'nb'; }
    return francResult;
  }

  const latinAmbiguous = [
    'fr','de','nl','it','es','pt','pl','tr','ro',
    'sv','da','nb','fi','cs','sk','hu','id','ms','vi','af',
  ];
  if (latinAmbiguous.includes(francResult)) {
    const langScore = allScores[francResult] ?? 0;
    if (langScore === 0 && enScore >= 1) return 'en';
    if (langScore > 0) return francResult;
  }

  const swScore = allScores['sw'] ?? 0;
  if (swScore >= 2) return 'sw';

  return francResult;
};

const detectLanguageOffline = async (text: string): Promise<string> => {
  const cleaned = cleanOcrText(text);
  console.log(`🧹 OCR cleaned (${text.length}→${cleaned.length} chars): "${cleaned.slice(0, 80)}"`);

  const scriptLang = detectScriptLanguage(cleaned);
  if (scriptLang) {
    console.log(`🔤 Script detection: ${scriptLang}`);
    return scriptLang;
  }

  const lowerText = cleaned.toLowerCase();

  const enPreScore = ENGLISH_UNIQUE_WORDS.filter(w => lowerText.includes(w)).length;
  if (enPreScore >= 3) {
    console.log(`🇬🇧 English pre-check: ${enPreScore} unique words`);
    return 'en';
  }

  const allScores = computeAllLangScores(lowerText);
  const best = getBestLangScore(allScores);
  if (best.score >= 4) {
    console.log(`⚡ Strong keyword: ${best.lang}(${best.score})`);
    return best.lang;
  }

  try {
    const { franc } = await import('franc-min');
    const francInput = cleaned.replace(/[^a-zA-Z\u00C0-\u024F\s]/g, ' ').trim();
    const words = francInput.split(/\s+/).filter(w => w.length > 2);
    const hasVowels = /[aeiouAEIOU\u00E0-\u00FC]/.test(francInput);

    if (francInput.length < 25 || words.length < 4 || !hasVowels) {
      if (enPreScore >= 1 && best.score === 0) return 'en';
      if (best.score >= 1) return best.lang;
      return 'unknown';
    }

    const iso3 = franc(francInput, { minLength: 3 });
    if (!iso3 || iso3 === 'und') {
      if (best.score >= 2) return best.lang;
      if (enPreScore >= 1) return 'en';
      return 'unknown';
    }

    const iso1 = FRANC_TO_ISO1[iso3];
    const francResult = iso1 ?? 'unknown';
    console.log(`🔍 franc: ${iso3} → ${francResult}`);

    if (francResult === 'unknown') {
      if (best.score >= 2) return best.lang;
      if (enPreScore >= 1) return 'en';
      return 'unknown';
    }

    const resolved = resolveLatinLanguage(francResult, lowerText);
    console.log(`✅ Final: ${resolved} (franc was: ${francResult})`);
    return resolved;
  } catch {
    if (best.score >= 2) return best.lang;
    if (enPreScore >= 1) return 'en';
    return 'unknown';
  }
};


const translateWithMyMemory = async (text: string, sourceCode: string): Promise<string | null> => {
  try {
    const localeCode = MYMEMORY_LOCALE_MAP[sourceCode] ?? sourceCode;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${localeCode}|en-GB&de=${encodeURIComponent(MY_EMAIL)}`;
    const response = await fetch(url);
    const data = await response.json();
    if (data.responseStatus !== 200) return null;
    const result: string = data.responseData.translatedText;
    const unchanged = result.trim().toLowerCase() === text.trim().toLowerCase();
    const tooShort = text.length > 80 && result.length < text.length * 0.25;
    if (unchanged || tooShort) return null;
    return result;
  } catch { return null; }
};


const translateWithGoogle = async (text: string, sourceCode: string): Promise<string | null> => {
  try {
    const chunks = splitIntoChunks(text, 1800);
    const translated: string[] = [];
    for (const chunk of chunks) {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceCode}&tl=en&dt=t&q=${encodeURIComponent(chunk)}`;
      const response = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        },
      });
      if (!response.ok) return null;
      const data = await response.json();
      translated.push(data[0].map((seg: any[]) => seg[0] ?? '').join(''));
    }
    return translated.join(' ') || null;
  } catch { return null; }
};

const translateWithLibreTranslate = async (text: string, sourceCode: string): Promise<string | null> => {
  const libreSourceMap: Record<string, string> = { zh: 'zh', nb: 'no' };
  const source = libreSourceMap[sourceCode] ?? sourceCode;
  try {
    const response = await fetch('https://libretranslate.com/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: text, source, target: 'en', format: 'text' }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.translatedText || null;
  } catch { return null; }
};

const splitIntoChunks = (text: string, maxLen: number): string[] => {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + maxLen, text.length);
    if (end < text.length) { const b = text.lastIndexOf(' ', end); if (b > start) end = b; }
    chunks.push(text.slice(start, end).trim());
    start = end;
  }
  return chunks.filter(Boolean);
};

const translateToEnglish = async (text: string): Promise<{ translatedText: string; detectedLanguage: string }> => {
  try {
    const detectedLang = await detectLanguageOffline(text);
    console.log('🌍 Detected:', detectedLang);
    if (detectedLang === 'en') return { translatedText: text, detectedLanguage: 'en' };
    const sourceLang = detectedLang === 'unknown' ? null : detectedLang;
    const langInfo = sourceLang ? LANGUAGE_MAP[sourceLang] : null;
    const sourceCode = langInfo?.myMemoryCode ?? sourceLang;
    if (!sourceCode || detectedLang === 'unknown') return { translatedText: text, detectedLanguage: 'unknown' };
    if (text.length <= 400) {
      const r = await translateWithMyMemory(text, sourceCode);
      if (r) return { translatedText: r, detectedLanguage: detectedLang };
    }
    const g = await translateWithGoogle(text, sourceCode);
    if (g) return { translatedText: g, detectedLanguage: detectedLang };
    const l = await translateWithLibreTranslate(text, sourceCode);
    if (l) return { translatedText: l, detectedLanguage: detectedLang };
    return { translatedText: text, detectedLanguage: detectedLang };
  } catch {
    return { translatedText: text, detectedLanguage: 'unknown' };
  }
};

const getLanguageLabel = (code: string): string => {
  if (code === 'unknown') return 'Unknown';
  if (code === 'other') return 'Non-English';
  return LANGUAGE_MAP[code]?.label ?? `Language (${code})`;
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function ScanCamera() {
  const insets = useSafeAreaInsets();

  const [permission, requestPermission] = useCameraPermissions();
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [detectedLanguage, setDetectedLanguage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [showTestModal, setShowTestModal] = useState(false);
  const [frameW, setFrameW] = useState(0);
  const [frameH, setFrameH] = useState(0);
  const [cameraViewH, setCameraViewH] = useState(0);
  const [layoutReady, setLayoutReady] = useState(false);
  const [scanSoundEnabled, setScanSoundEnabled] = useState(true);

  const cameraRef = useRef<any>(null);
  const frameDims = useRef({ w: 0, h: 0 });

  const movePan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const framePos = useRef({ x: 0, y: 0 });

  const initFrame = (camH: number) => {
    const w = SCREEN_WIDTH * 0.85;
    const h = SCREEN_WIDTH * 0.55;
    const x = (SCREEN_WIDTH - w) / 2;
    const y = (camH - h) / 2;
    frameDims.current = { w, h };
    framePos.current = { x, y };
    movePan.setValue({ x, y });
    setFrameW(w);
    setFrameH(h);
    setLayoutReady(true);
  };

  const dragStart = useRef({ x: 0, y: 0 });

  const movePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        dragStart.current = { x: movePan.x._value, y: movePan.y._value };
      },
  onPanResponderMove: (_, gs) => {
  const maxW = SCREEN_WIDTH - movePan.x._value;
  const maxH = (cameraViewH > 0 ? cameraViewH : SCREEN_HEIGHT) - movePan.y._value;
  const newW = Math.max(MIN_FRAME_SIZE, Math.min(maxW, resizeStart.current.w + gs.dx));
  const newH = Math.max(MIN_FRAME_SIZE, Math.min(maxH, resizeStart.current.h + gs.dy));
  frameDims.current = { w: newW, h: newH };
  setFrameW(newW);
  setFrameH(newH);
},
      onPanResponderRelease: () => {
        framePos.current = { x: movePan.x._value, y: movePan.y._value };
      },
    })
  ).current;

  const resizeStart = useRef({ w: 0, h: 0 });
  const resizePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        resizeStart.current = { w: frameDims.current.w, h: frameDims.current.h };
      },
      onPanResponderMove: (_, gs) => {
        const maxW = SCREEN_WIDTH - movePan.x._value;
        const maxH = (cameraViewH > 0 ? cameraViewH : SCREEN_HEIGHT) - movePan.y._value;
        const newW = Math.max(MIN_FRAME_SIZE, Math.min(maxW, resizeStart.current.w + gs.dx));
        const newH = Math.max(MIN_FRAME_SIZE, Math.min(maxH, resizeStart.current.h + gs.dy));
        frameDims.current = { w: newW, h: newH };
        setFrameW(newW);
        setFrameH(newH);
      },
    })
  ).current;

  useEffect(() => {
    const init = async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) { setUserId(null); return; }
      setUserId(user.id);
      const { data } = await supabase
        .from('user_settings').select('scan_sound').eq('user_id', user.id).single();
      if (data) setScanSoundEnabled(data.scan_sound);
    };
    init();
  }, []);

  const resetFrame = () => {
    const w = SCREEN_WIDTH * 0.85;
    const h = SCREEN_WIDTH * 0.55;
    const x = (SCREEN_WIDTH - w) / 2;
    const y = cameraViewH > 0 ? (cameraViewH - h) / 2 : (SCREEN_HEIGHT - h) / 2 - 60;
    frameDims.current = { w, h };
    framePos.current = { x, y };
    movePan.setValue({ x, y });
    setFrameW(w);
    setFrameH(h);
  };

const cropToFrame = async (photo: any) => {
  try {
    const { width: imgW, height: imgH, uri } = photo;

    const effectiveCamH = cameraViewH > 0 ? cameraViewH : SCREEN_HEIGHT;
    const effectiveCamW = SCREEN_WIDTH;

    // ── FIX: normalize photo to match screen aspect ratio ──────────
    // Camera photo may have different aspect ratio than the preview.
    // Resize to screen dimensions first so scale factors are 1:1.
    const targetW = effectiveCamW * 2;  // 2x for sharpness
    const targetH = effectiveCamH * 2;

    const normalized = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: targetW, height: targetH } }],
      { compress: 1, format: ImageManipulator.SaveFormat.JPEG }
    );

    const scaleX = targetW / effectiveCamW;
    const scaleY = targetH / effectiveCamH;
    // ───────────────────────────────────────────────────────────────

    const fx = framePos.current.x;
    const fy = framePos.current.y;
    const fw = Math.max(50, frameDims.current.w);
    const fh = Math.max(50, frameDims.current.h);

    const cropX = Math.max(0, Math.round(fx * scaleX));
    const cropY = Math.max(0, Math.round(fy * scaleY));
    const cropW = Math.min(targetW - cropX, Math.round(fw * scaleX));
    const cropH = Math.min(targetH - cropY, Math.round(fh * scaleY));

    console.log(
      `📐 Crop: frame(${fx.toFixed(0)},${fy.toFixed(0)} ${fw.toFixed(0)}×${fh.toFixed(0)})` +
      ` camH=${effectiveCamH} camW=${effectiveCamW}` +
      ` → photo(${cropX},${cropY} ${cropW}×${cropH}) normalized(${targetW}×${targetH})`
    );

    if (cropW < 50 || cropH < 50) {
      console.warn('⚠️ Crop region too small — using full image');
      return uri;
    }

    const cropped = await ImageManipulator.manipulateAsync(
      normalized.uri,
      [{ crop: { originX: cropX, originY: cropY, width: cropW, height: cropH } }],
      { compress: 1, format: ImageManipulator.SaveFormat.JPEG }
    );
    return cropped.uri;
  } catch (err) {
    console.error('Crop error:', err);
    return photo.uri;
  }
};
 const capturePhoto = async () => {
  if (!cameraRef.current) return;
  try {
    setIsProcessing(true);
    
    // ── FIX: read directly from Animated values, not framePos.current ──
    framePos.current = { 
      x: movePan.x._value, 
      y: movePan.y._value 
    };
    // ────────────────────────────────────────────────────────────────────

    const photo = await cameraRef.current.takePictureAsync({
      quality: 0.9,
      skipProcessing: false,
      shutterSound: scanSoundEnabled,
    });
    const croppedUri = await cropToFrame(photo);
    setCapturedImage(croppedUri);
    await processOCR(croppedUri);
  } catch (err) {
    console.error('Capture error:', err);
    setIsProcessing(false);
  }
};

  const processOCR = async (imageUri: string) => {
    setExtractedText('');
    setTranslatedText('');
    setDetectedLanguage('');
    try {
      const result = await TextRecognition.recognize(imageUri);
      const raw = result.text?.trim() || '';
      if (!raw) {
        setExtractedText('No text detected. Please try again.');
        setIsProcessing(false);
        return;
      }
      setExtractedText(raw);
      setIsProcessing(false);
      setIsTranslating(true);
      const { translatedText: translated, detectedLanguage: lang } = await translateToEnglish(raw);
      setTranslatedText(translated);
      setDetectedLanguage(lang);
    } catch (err) {
      console.error('OCR error:', err);
      setExtractedText('Error extracting text. Please try again.');
    } finally {
      setIsProcessing(false);
      setIsTranslating(false);
    }
  };

  const runTestSample = async (sampleText: string) => {
    setShowTestModal(false);
    setCapturedImage('test');
    setExtractedText(sampleText);
    setTranslatedText('');
    setDetectedLanguage('');
    setIsTranslating(true);
    try {
      const { translatedText: translated, detectedLanguage: lang } = await translateToEnglish(sampleText);
      setTranslatedText(translated);
      setDetectedLanguage(lang);
    } catch (e) { console.error(e); }
    finally { setIsTranslating(false); }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setExtractedText('');
    setTranslatedText('');
    setDetectedLanguage('');
  };

  const handleUseThisScan = () => {
    if (!userId) return;
    router.push({
      pathname: '/scanResults',
      params: { extractedText: translatedText || extractedText, userId },
    });
  };

  const handleBack = () => router.back();
  const isEnglish = detectedLanguage === 'en';

  if (!permission) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Checking camera permissions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContent}>
          <Text style={{ marginBottom: 20, textAlign: 'center' }}>Camera permission required to scan.</Text>
          <CustomButton title="Grant Permission" onPress={requestPermission} variant="green" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#1F1F1F" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scan Ingredients</Text>
        <TouchableOpacity onPress={() => setShowTestModal(true)} style={styles.testButton}>
          <Ionicons name="flask-outline" size={16} color={colors.primary} />
          <Text style={styles.testButtonText}>Test</Text>
        </TouchableOpacity>
      </View>

      {!capturedImage ? (
        <View
          style={styles.cameraContainer}
          onLayout={e => {
            const h = e.nativeEvent.layout.height;
            if (h > 0 && h !== cameraViewH) {
              setCameraViewH(h);
              if (!layoutReady) initFrame(h);
            }
          }}
        >
          <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />

          {layoutReady && (
            <Animated.View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Animated.View style={[styles.overlayDark, { height: movePan.y }]} />
              <Animated.View style={{ flexDirection: 'row', height: frameH }}>
                <Animated.View style={[styles.overlayDark, { width: movePan.x }]} />
                <View style={{ width: frameW }} />
                <View style={[styles.overlayDark, { flex: 1 }]} />
              </Animated.View>
              <View style={[styles.overlayDark, { flex: 1 }]} />
            </Animated.View>
          )}

          {layoutReady && (
            <Animated.View
              style={[styles.scanFrame, {
                left: movePan.x,
                top: movePan.y,
                width: frameW,
                height: frameH,
              }]}
            >
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />

              <View style={styles.moveHandle} {...movePanResponder.panHandlers}>
                <Ionicons name="move-outline" size={18} color="rgba(255,255,255,0.9)" />
                <Text style={styles.moveHint}>drag to move</Text>
              </View>

              <View style={styles.resizeHandle} {...resizePanResponder.panHandlers}>
                <Ionicons name="resize-outline" size={15} color="#fff" />
              </View>
            </Animated.View>
          )}

          <View style={styles.bottomControls}>
            <Text style={styles.guideText}>Drag centre to move • Pull corner to resize</Text>
            <View style={styles.captureRow}>
              <TouchableOpacity onPress={resetFrame} style={styles.sideBtn}>
                <Ionicons name="refresh-outline" size={20} color="#fff" />
                <Text style={styles.sideBtnText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={capturePhoto} style={styles.captureButton} activeOpacity={0.8}>
                <View style={styles.captureButtonInner}>
                  <Ionicons name="camera" size={30} color="#fff" />
                </View>
              </TouchableOpacity>
              <View style={styles.sideBtn}>
                <Text style={styles.frameSizeText}>{Math.round(frameW)}×{Math.round(frameH)}</Text>
                <Text style={styles.sideBtnText}>frame px</Text>
              </View>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.resultsContainer}>
          {capturedImage !== 'test' ? (
            <Image source={{ uri: capturedImage }} style={styles.imagePreview} resizeMode="cover" />
          ) : (
            <View style={styles.testBanner}>
              <Ionicons name="flask" size={14} color={colors.primary} />
              <Text style={styles.testBannerText}>Test mode — dummy ingredient text</Text>
            </View>
          )}

          {isProcessing ? (
            <View style={styles.processingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.processingText}>Extracting text...</Text>
            </View>
          ) : (
            <>
              <ScrollView style={styles.textScrollView} showsVerticalScrollIndicator={false}>
                {detectedLanguage && !isTranslating ? (
                  <View style={styles.langRow}>
                    <View style={styles.langBadge}>
                      <Ionicons name="language" size={13} color={colors.primary} />
                      <Text style={styles.langBadgeText}>{getLanguageLabel(detectedLanguage)} Detected</Text>
                    </View>
                    {!isEnglish && detectedLanguage !== 'unknown' && (
                      <View style={[styles.langBadge, styles.translatedBadge]}>
                        <Ionicons name="checkmark-circle" size={13} color="#2e7d32" />
                        <Text style={[styles.langBadgeText, { color: '#2e7d32' }]}>Translated to English</Text>
                      </View>
                    )}
                    {detectedLanguage === 'unknown' && (
                      <View style={[styles.langBadge, styles.unknownBadge]}>
                        <Ionicons name="help-circle" size={13} color="#b45309" />
                        <Text style={[styles.langBadgeText, { color: '#b45309' }]}>Language not detected</Text>
                      </View>
                    )}
                  </View>
                ) : null}

                {isTranslating && (
                  <View style={styles.translatingRow}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={styles.translatingText}>Detecting language & translating...</Text>
                  </View>
                )}

                {!isTranslating && (
                  !isEnglish && translatedText && detectedLanguage !== 'unknown' ? (
                    <>
                      <Text style={styles.sectionLabel}>Translated Text (English)</Text>
                      <Text selectable style={styles.extractedText}>{translatedText}</Text>
                      <View style={styles.divider} />
                      <Text style={styles.sectionLabel}>Original Text</Text>
                      <Text selectable style={[styles.extractedText, styles.originalText]}>{extractedText}</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.sectionLabel}>Extracted Text</Text>
                      <Text selectable style={styles.extractedText}>{extractedText}</Text>
                    </>
                  )
                )}

                {isTranslating && extractedText ? (
                  <>
                    <Text style={[styles.sectionLabel, { marginTop: 12 }]}>Extracted Text</Text>
                    <Text selectable style={[styles.extractedText, { opacity: 0.5 }]}>{extractedText}</Text>
                  </>
                ) : null}
              </ScrollView>

              <View style={styles.actionButtons}>
                <TouchableOpacity style={styles.retakeButton} onPress={handleRetake} activeOpacity={0.7}>
                  <Ionicons name="refresh" size={20} color={colors.primary} />
                  <Text style={styles.retakeButtonText}>Retake</Text>
                </TouchableOpacity>
                {isTranslating ? (
                  <View style={[styles.translatingBtn, { flex: 1, marginLeft: 12 }]}>
                    <ActivityIndicator size="small" color="#fff" />
                    <Text style={styles.translatingBtnText}>Translating...</Text>
                  </View>
                ) : (
                  <CustomButton
                    title="Use This Scan"
                    onPress={handleUseThisScan}
                    variant="green"
                    style={{ flex: 1, marginLeft: 12 }}
                  />
                )}
              </View>
            </>
          )}
        </View>
      )}

      {/* ── Test samples modal ── */}
      <Modal visible={showTestModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Test ingredient samples</Text>
              <TouchableOpacity onPress={() => setShowTestModal(false)}>
                <Ionicons name="close" size={22} color="#1F1F1F" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSubtitle}>
              Tap a language to test detection + translation without scanning
            </Text>
            <FlatList
              data={TEST_SAMPLES}
              keyExtractor={item => item.lang}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.testRow} onPress={() => runTestSample(item.text)} activeOpacity={0.7}>
                  <Text style={styles.testFlag}>{item.flag}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.testLang}>{item.lang}</Text>
                    <Text style={styles.testPreview} numberOfLines={1}>{item.text.slice(0, 55)}...</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#ccc" />
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: '#f0f0f0' }} />}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20,
    height: HEADER_HEIGHT,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#1F1F1F' },
  testButton: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5,
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: 20,
  },
  testButtonText: { fontSize: 12, color: colors.primary, fontWeight: '600' },

  cameraContainer: { flex: 1, backgroundColor: '#000', overflow: 'hidden' },
  overlayDark: { backgroundColor: 'rgba(0,0,0,0.55)' },

  scanFrame: {
    position: 'absolute',
    borderWidth: 2, borderColor: colors.primary, borderRadius: 10,
  },
  corner: { position: 'absolute', width: 20, height: 20, borderColor: '#fff' },
  cornerTL: { top: -2, left: -2, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  cornerTR: { top: -2, right: -2, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  cornerBL: { bottom: -2, left: -2, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 },
  cornerBR: { bottom: -2, right: -2, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 },
  moveHandle: {
    position: 'absolute', top: '50%', left: '50%',
    transform: [{ translateX: -48 }, { translateY: -16 }],
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  moveHint: { color: 'rgba(255,255,255,0.85)', fontSize: 11 },
  resizeHandle: {
    position: 'absolute', bottom: -2, right: -2,
    width: 30, height: 30,
    backgroundColor: colors.primary,
    borderRadius: 6, alignItems: 'center', justifyContent: 'center',
  },

  bottomControls: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    height: BOTTOM_CONTROLS_HEIGHT,
    paddingBottom: 24, paddingTop: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center', gap: 10,
  },
  guideText: { color: '#fff', fontSize: 12, opacity: 0.85 },
  captureRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 36, width: '100%',
  },
  captureButton: {
    width: 70, height: 70, borderRadius: 35,
    backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center',
  },
  captureButtonInner: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  sideBtn: { alignItems: 'center', gap: 2, minWidth: 60 },
  sideBtnText: { color: 'rgba(255,255,255,0.7)', fontSize: 10 },
  frameSizeText: { color: '#fff', fontSize: 12, fontWeight: '600' },

  resultsContainer: { flex: 1, backgroundColor: '#fff', padding: 16 },
  imagePreview: { width: '100%', height: 160, marginBottom: 12, borderRadius: 12 },
  testBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.primary + '15',
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 8, marginBottom: 12,
  },
  testBannerText: { fontSize: 13, color: colors.primary, fontWeight: '500' },
  processingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  processingText: { marginTop: 10, fontSize: 16, color: '#1F1F1F' },
  textScrollView: { flex: 1, backgroundColor: '#f8f9fa', borderRadius: 12, padding: 16 },
  langRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  langBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: colors.primary + '15',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  translatedBadge: { backgroundColor: '#e8f5e9' },
  unknownBadge: { backgroundColor: '#fef3c7' },
  langBadgeText: { fontSize: 12, color: colors.primary, fontWeight: '600' },
  translatingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  translatingText: { fontSize: 13, color: colors.primary },
  sectionLabel: {
    fontSize: 11, fontWeight: '700', color: '#999',
    marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  extractedText: { fontSize: 14, color: '#333', lineHeight: 22 },
  originalText: { color: '#aaa', fontSize: 13, lineHeight: 20 },
  divider: { height: 1, backgroundColor: '#e0e0e0', marginVertical: 14 },
  actionButtons: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  retakeButton: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 16,
    borderWidth: 1, borderColor: colors.primary, borderRadius: 8,
  },
  retakeButtonText: { marginLeft: 8, fontSize: 14, color: colors.primary, fontWeight: '600' },
  translatingBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14, paddingHorizontal: 16,
    backgroundColor: colors.primary, borderRadius: 8, opacity: 0.55,
  },
  translatingBtnText: { fontSize: 14, color: '#fff', fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingTop: 20, paddingHorizontal: 20, paddingBottom: 40,
    maxHeight: SCREEN_HEIGHT * 0.75,
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#1F1F1F' },
  modalSubtitle: { fontSize: 13, color: '#888', marginBottom: 16 },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  testFlag: { fontSize: 26 },
  testLang: { fontSize: 15, fontWeight: '600', color: '#1F1F1F', marginBottom: 2 },
  testPreview: { fontSize: 12, color: '#999' },
  loadingText: { marginTop: 16, fontSize: 16, color: '#1F1F1F' },
  centerContent: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
});