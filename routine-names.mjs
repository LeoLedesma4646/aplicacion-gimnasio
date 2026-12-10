import { currentLocale } from './i18n.mjs';

// Saved routine and session titles stay in Spanish because the plan and the weekly
// progress match routines by that exact text. Only the display is translated.
// Earlier titles stay listed so past sessions are still shown in each language.
// Each row follows the language order of LANGUAGES in i18n.mjs, without Spanish.
const codes = ['en', 'zh-Hans', 'hi', 'ar', 'fr', 'bn', 'pt', 'id', 'ur'];

const names = {
  'Full body 1 · pecho, espalda y glúteos': ['Full body 1 · chest, back and glutes', '全身 1 · 胸、背与臀', 'फुल बॉडी 1 · छाती, पीठ और ग्लूट्स', 'الجسم كاملًا 1 · الصدر والظهر والألوية', 'Corps entier 1 · pectoraux, dos et fessiers', 'ফুল বডি ১ · বুক, পিঠ ও গ্লুটস', 'Corpo inteiro 1 · peito, costas e glúteos', 'Seluruh tubuh 1 · dada, punggung, dan glutes', 'فل باڈی 1 · سینہ، کمر اور کولہے'],
  'Full body 2 · espalda, femorales y pantorrillas': ['Full body 2 · back, hamstrings and calves', '全身 2 · 背部、腘绳肌与小腿', 'फुल बॉडी 2 · पीठ, हैमस्ट्रिंग और पिंडली', 'الجسم كاملًا 2 · الظهر وأوتار الركبة والسمانة', 'Corps entier 2 · dos, ischio-jambiers et mollets', 'ফুল বডি ২ · পিঠ, হ্যামস্ট্রিং ও কাফ', 'Corpo inteiro 2 · costas, posteriores e panturrilhas', 'Seluruh tubuh 2 · punggung, hamstring, dan betis', 'فل باڈی 2 · کمر، ہیمسٹرنگ اور پنڈلیاں'],
  'Full body 3 · hombros, brazos y cadera': ['Full body 3 · shoulders, arms and hips', '全身 3 · 肩、手臂与髋部', 'फुल बॉडी 3 · कंधे, बाँहें और कूल्हे', 'الجسم كاملًا 3 · الكتفان والذراعان والورك', 'Corps entier 3 · épaules, bras et hanches', 'ফুল বডি ৩ · কাঁধ, বাহু ও নিতম্ব', 'Corpo inteiro 3 · ombros, braços e quadril', 'Seluruh tubuh 3 · bahu, lengan, dan pinggul', 'فل باڈی 3 · کندھے، بازو اور کولہے'],
  'Lunes · empuje y tirón': ['Monday · push and pull', '周一 · 推与拉', 'सोमवार · पुश और पुल', 'الاثنين · دفع وسحب', 'Lundi · poussée et tirage', 'সোমবার · পুশ ও পুল', 'Segunda · empurrar e puxar', 'Senin · dorong dan tarik', 'پیر · پُش اور پُل'],
  'Miércoles · espalda, femoral y pantorrilla': ['Wednesday · back, hamstrings and calves', '周三 · 背部、腘绳肌与小腿', 'बुधवार · पीठ, हैमस्ट्रिंग और पिंडली', 'الأربعاء · الظهر وأوتار الركبة والسمانة', 'Mercredi · dos, ischio-jambiers et mollets', 'বুধবার · পিঠ, হ্যামস্ট্রিং ও কাফ', 'Quarta · costas, posteriores e panturrilhas', 'Rabu · punggung, hamstring, dan betis', 'بدھ · کمر، ہیمسٹرنگ اور پنڈلیاں'],
  'Viernes · fuerza unilateral y torso': ['Friday · single-leg strength and upper body', '周五 · 单侧力量与上肢', 'शुक्रवार · एक-तरफ़ा ताकत और ऊपरी शरीर', 'الجمعة · قوة أحادية الجانب والجزء العلوي', 'Vendredi · force unilatérale et haut du corps', 'শুক্রবার · একপাশের শক্তি ও ঊর্ধ্বাঙ্গ', 'Sexta · força unilateral e tronco', 'Jumat · kekuatan unilateral dan tubuh bagian atas', 'جمعہ · یک طرفہ طاقت اور اوپری جسم'],
  'Full body · Lunes': ['Full body · Monday', '全身 · 周一', 'पूरा शरीर · सोमवार', 'الجسم كاملًا · الاثنين', 'Corps entier · lundi', 'পুরো শরীর · সোমবার', 'Corpo inteiro · segunda', 'Seluruh tubuh · Senin', 'پورا جسم · پیر'],
  'Full body · Miércoles': ['Full body · Wednesday', '全身 · 周三', 'पूरा शरीर · बुधवार', 'الجسم كاملًا · الأربعاء', 'Corps entier · mercredi', 'পুরো শরীর · বুধবার', 'Corpo inteiro · quarta', 'Seluruh tubuh · Rabu', 'پورا جسم · بدھ'],
  'Full body · Viernes': ['Full body · Friday', '全身 · 周五', 'पूरा शरीर · शुक्रवार', 'الجسم كاملًا · الجمعة', 'Corps entier · vendredi', 'পুরো শরীর · শুক্রবার', 'Corpo inteiro · sexta', 'Seluruh tubuh · Jumat', 'پورا جسم · جمعہ'],
};

// Returns the routine title in the interface language. Titles written by the user
// that are not in the table keep their original wording.
export function routineLabel(title) {
  if (typeof title !== 'string' || !Object.hasOwn(names, title)) return title;
  const position = codes.indexOf(currentLocale());
  return position < 0 ? title : names[title][position];
}
