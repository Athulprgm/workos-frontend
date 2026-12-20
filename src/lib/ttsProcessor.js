/**
 * Work OS — Malayalam & Technical Speech Normalization Processor
 *
 * Provides:
 * 1. Automatic script & language detection (Malayalam, Mixed/Manglish, English).
 * 2. High-fidelity Malayalam phonetic converter for natural speech synthesis.
 * 3. Markdown, emoji, and symbol sanitization.
 * 4. Technical acronym expansion & phonetic pronunciation normalization.
 * 5. Sentence segmentation preventing browser speech timeouts.
 */

// Common Malayalam phrases mapped to natural phonetic human speech
const MALAYALAM_PHONETIC_PHRASES = [
    { pattern: /പ്രശ്നമുണ്ടെങ്കിൽ/g, replace: 'Prashnam undenkil' },
    { pattern: /പ്രശ്നമുണ്ടോ/g, replace: 'Prashnam undo' },
    { pattern: /പ്രശ്നമില്ല/g, replace: 'Prashnam illa' },
    { pattern: /പ്രശ്നം/g, replace: 'Prashnam' },
    { pattern: /സീനില്ല/g, replace: 'Scene illa' },
    { pattern: /സീനുണ്ടോ/g, replace: 'Scene undo' },
    { pattern: /സീൻ/g, replace: 'Scene' },
    { pattern: /നമുക്ക്/g, replace: 'Namukku' },
    { pattern: /നമ്മൾ/g, replace: 'Nammal' },
    { pattern: /നമ്മുടെ/g, replace: 'Nammude' },
    { pattern: /പറയൂ/g, replace: 'Parayu' },
    { pattern: /പറ,/g, replace: 'Para,' },
    { pattern: /പറ\b/g, replace: 'Para' },
    { pattern: /സുഖമാണോ/g, replace: 'Sukhamano' },
    { pattern: /സുഖമല്ലേ/g, replace: 'Sukhamalle' },
    { pattern: /സുഖമാണ്/g, replace: 'Sukhamaanu' },
    { pattern: /വിശേഷം/g, replace: 'Vishesham' },
    { pattern: /വിശേഷങ്ങൾ/g, replace: 'Visheshangal' },
    { pattern: /എന്തൊക്കെയുണ്ട്/g, replace: 'Enthokkeyundu' },
    { pattern: /എന്താണ്/g, replace: 'Enthaanu' },
    { pattern: /എനിക്ക്/g, replace: 'Enikku' },
    { pattern: /നിങ്ങൾക്ക്/g, replace: 'Ningalkku' },
    { pattern: /മച്ചൂ/g, replace: 'Machu' },
    { pattern: /മച്ചാനേ/g, replace: 'Machane' },
    { pattern: /ബ്രോ/g, replace: 'Bro' },
    { pattern: /മോനേ/g, replace: 'Mwone' },
    { pattern: /മോനെ/g, replace: 'Mwone' },
    { pattern: /എടാ/g, replace: 'Eda' },
    { pattern: /സെറ്റാക്കാം/g, replace: 'Set aakkam' },
    { pattern: /സെറ്റാക്കി/g, replace: 'Set aakki' },
    { pattern: /സെറ്റാണ്/g, replace: 'Set aanu' },
    { pattern: /സെറ്റ്/g, replace: 'Set' },
    { pattern: /പൊളി/g, replace: 'Pwoli' },
    { pattern: /അടിപൊളി/g, replace: 'Adipoli' },
    { pattern: /നമസ്കാരം/g, replace: 'Namaskaram' },
    { pattern: /ഹലോ/g, replace: 'Hello' },
    { pattern: /ഹായ്/g, replace: 'Hi' },
    { pattern: /ഇവിടെയുണ്ട്/g, replace: 'Ivideyundu' },
    { pattern: /സഹായിക്കണം/g, replace: 'Sahayikkanam' },
    { pattern: /ചെയ്യാം/g, replace: 'Cheyyam' },
    { pattern: /ചെയ്യൂ/g, replace: 'Cheyyu' },
    { pattern: /നോക്കട്ടെ/g, replace: 'Nokkatte' },
    { pattern: /ഇന്നത്തെ/g, replace: 'Innathe' },
    { pattern: /നാളത്തെ/g, replace: 'Naalathe' },
    { pattern: /പെൻഡിംഗ്/g, replace: 'Pending' },
    { pattern: /ടാസ്ക്കുകൾ/g, replace: 'Tasks' },
    { pattern: /ടാസ്ക്/g, replace: 'Task' },
    { pattern: /പ്രൊജക്റ്റ്/g, replace: 'Project' },
    { pattern: /പ്രൊജക്റ്റുകൾ/g, replace: 'Projects' },
    { pattern: /വർക്ക്\s*ലോഗ്/g, replace: 'Work Log' },
    { pattern: /വർക്ക്സ്പേസ്/g, replace: 'Workspace' },
    { pattern: /റിപ്പോർട്ട്/g, replace: 'Report' },
    { pattern: /സ്റ്റാറ്റസ്/g, replace: 'Status' },
    { pattern: /പൂർത്തിയായി/g, replace: 'Poorthiyaayi' },
    { pattern: /പൂർത്തിയാക്കി/g, replace: 'Complete aakki' },
    { pattern: /കാണിക്കൂ/g, replace: 'Kaanikku' },
    { pattern: /തുറക്കൂ/g, replace: 'Open cheyyu' },
    { pattern: /കൂടുതൽ/g, replace: 'Kooduthal' },
    { pattern: /കുറയ്ക്കൂ/g, replace: 'Kurakku' },
    { pattern: /കൂട്ടൂ/g, replace: 'Koottu' },
    { pattern: /വോളിയം/g, replace: 'Volume' },
    { pattern: /ക്രോം/g, replace: 'Chrome' },
    { pattern: /സ്ക്രീൻഷോട്ട്/g, replace: 'Screenshot' },
    { pattern: /ഫോൾഡർ/g, replace: 'Folder' },
    { pattern: /സെറ്റിംഗ്സ്/g, replace: 'Settings' },
    { pattern: /എല്ലാം/g, replace: 'Ellaam' },
    { pattern: /റെഡിയാണ്/g, replace: 'Ready aanu' },
    { pattern: /ഉണ്ട്/g, replace: 'Undu' },
    { pattern: /ഇല്ല/g, replace: 'Illa' },
    { pattern: /വേണം/g, replace: 'Venam' },
    { pattern: /തുടങ്ങാം/g, replace: 'Thudangaam' },
    { pattern: /ഇപ്പോൾ/g, replace: 'Ippol' },
    { pattern: /തീർക്കാം/g, replace: 'Theerkkaam' },
    { pattern: /നോക്കാം/g, replace: 'Nokkaam' },
    { pattern: /പരിപാടി/g, replace: 'Paripaadi' },
    { pattern: /കൂടെയുണ്ട്/g, replace: 'Koodeyundu' },
    { pattern: /പവർ/g, replace: 'Power' },
    { pattern: /കൂളായി/g, replace: 'Cool aayi' },
    { pattern: /ഒരു പുതിയ ടാസ്ക്/g, replace: 'Oru puthiya task' },
    { pattern: /പുതിയ/g, replace: 'Puthiya' },
    { pattern: /ഉണ്ടാക്കിയിട്ടുണ്ട്/g, replace: 'Undaakkiyittundu' },
    { pattern: /ചേർത്തിട്ടുണ്ട്/g, replace: 'Cherthittundu' },
    { pattern: /ചേർത്തു/g, replace: 'Cherthu' },
    { pattern: /വിജയകരമായി/g, replace: 'Vijayakaramaayi' },
    { pattern: /രേഖപ്പെടുത്തി/g, replace: 'Rekhapeduthi' },
    { pattern: /കണ്ടെത്തി/g, replace: 'Kandethi' },
    { pattern: /കണ്ടെത്താനായില്ല/g, replace: 'Kandethanaayilla' },
    { pattern: /കാലാവധി/g, replace: 'Kaalaavadhi' },
    { pattern: /കഴിഞ്ഞവ/g, replace: 'Kazhinjava' },
    { pattern: /കഴിഞ്ഞ/g, replace: 'Kazhinja' },
    { pattern: /ആദ്യത്തേത്/g, replace: 'Aadyatheyathu' },
    { pattern: /മുൻഗണനയുള്ള/g, replace: 'Munganana ulla' },
    { pattern: /മുൻഗണന/g, replace: 'Munganana' },
    { pattern: /അടിയന്തിര/g, replace: 'Adiyanthira' },
    { pattern: /പ്രധാന/g, replace: 'Pradhaana' },
    { pattern: /പ്രധാനം/g, replace: 'Pradhaanam' },
    { pattern: /മണിക്കൂർ/g, replace: 'Manikkoor' },
    { pattern: /മിനിറ്റ്/g, replace: 'Minittu' },
    { pattern: /ഇന്നലെ/g, replace: 'Innale' },
    { pattern: /ഇന്നലത്തെ/g, replace: 'Innalathe' },
    { pattern: /നാളെ/g, replace: 'Naale' },
    { pattern: /ഇന്ന്/g, replace: 'Innu' },
    { pattern: /തീർച്ചയായും/g, replace: 'Theerchayaayum' },
    { pattern: /പറഞ്ഞോളൂ/g, replace: 'Paranjolu' },
    { pattern: /ചെയ്തു തരേണ്ടത്/g, replace: 'Cheythu tharendathu' },
    { pattern: /ചെയ്യേണ്ടത്/g, replace: 'Cheyyendathu' },
    { pattern: /സെറ്റാക്കി തരാം/g, replace: 'Set aakki tharaam' },
    { pattern: /ട്ടോ/g, replace: 'tto' },
    { pattern: /കേട്ടോ/g, replace: 'ketto' },
];

// Common Technical & Industry Acronyms to expand for clear phonetic pronunciation
const TECHNICAL_ACRONYMS = [
    { pattern: /\bAPI\b/g, speech: 'A P I', mlSpeech: 'എ പി ഐ' },
    { pattern: /\bAPIs\b/g, speech: 'A P Is', mlSpeech: 'എ പി ഐസ്' },
    { pattern: /\bUI\b/g, speech: 'U I', mlSpeech: 'യു ഐ' },
    { pattern: /\bUX\b/g, speech: 'U X', mlSpeech: 'യു എക്സ്' },
    { pattern: /\bPR\b/g, speech: 'P R', mlSpeech: 'പി ആർ' },
    { pattern: /\bPRs\b/g, speech: 'P Rs', mlSpeech: 'പി ആറുകൾ' },
    { pattern: /\bQA\b/g, speech: 'Q A', mlSpeech: 'ക്യു എ' },
    { pattern: /\bID\b/g, speech: 'I D', mlSpeech: 'ഐ ഡി' },
    { pattern: /\bIDs\b/g, speech: 'I Ds', mlSpeech: 'ഐ ഡികൾ' },
    { pattern: /\bSQL\b/g, speech: 'S Q L', mlSpeech: 'എസ് ക്യു എൽ' },
    { pattern: /\bAI\b/g, speech: 'A I', mlSpeech: 'എ ഐ' },
    { pattern: /\bOS\b/g, speech: 'O S', mlSpeech: 'ഒ എസ്' },
    { pattern: /\bDB\b/g, speech: 'database', mlSpeech: 'ഡാറ്റാബേസ്' },
    { pattern: /\bURL\b/g, speech: 'U R L', mlSpeech: 'യു ആർ എൽ' },
    { pattern: /\bHTTP\b/g, speech: 'H T T P', mlSpeech: 'എച്ച് ടി ടി പി' },
    { pattern: /\bHTTPS\b/g, speech: 'H T T P S', mlSpeech: 'എച്ച് ടി ടി പി എസ്' },
    { pattern: /\bCI\/CD\b/g, speech: 'C I C D', mlSpeech: 'സി ഐ സി ഡി' },
    { pattern: /\bCLI\b/g, speech: 'C L I', mlSpeech: 'സി എൽ ഐ' },
    { pattern: /\bSDK\b/g, speech: 'S D K', mlSpeech: 'എസ് ഡി കെ' },
    { pattern: /\bWork OS\b/gi, speech: 'Work O S', mlSpeech: 'വർക്ക് ഒ എസ്' },
    { pattern: /\bJuju\b/gi, speech: 'Joo-joo', mlSpeech: 'ജൂജു' },
];

// Malayalam specific abbreviations & symbols
const MALAYALAM_ABBREVIATIONS = [
    { pattern: /നം\./g, replace: 'നമ്പർ ' },
    { pattern: /കി\.മീ\./g, replace: 'കിലോമീറ്റർ ' },
    { pattern: /സെ\.മീ\./g, replace: 'സെന്റീമീറ്റർ ' },
    { pattern: /മിനി\./g, replace: 'മിനിറ്റ് ' },
    { pattern: /മണി\./g, replace: 'മണിക്കൂർ ' },
    { pattern: /₹\s*(\d+)/g, replace: '$1 രൂപ' },
    { pattern: /(\d+)\s*%/g, replace: '$1 ശതമാനം' },
    { pattern: /&/g, replace: ' and ' },
    { pattern: /\bv\/s\b|\bvs\b/gi, replace: ' versus ' },
];

/**
 * Detect whether text contains Malayalam script (Unicode block \u0D00-\u0D7F)
 */
export function isMalayalam(text) {
    if (!text || typeof text !== 'string') return false;
    return /[\u0D00-\u0D7F]/.test(text);
}

const LOCAL_STORAGE_DICT_KEY = 'juju_tts_custom_pronunciations';

export function getCustomDictionary() {
    try {
        const stored = localStorage.getItem(LOCAL_STORAGE_DICT_KEY);
        if (stored) return JSON.parse(stored);
    } catch { /* ignore */ }
    return {};
}

export function saveCustomDictionary(dict) {
    try {
        localStorage.setItem(LOCAL_STORAGE_DICT_KEY, JSON.stringify(dict));
    } catch { /* ignore */ }
}

export function getLanguageMetrics(text) {
    if (!text || typeof text !== 'string') {
        return { isMalayalam: false, hasEnglish: false, type: 'empty', malayalamRatio: 0 };
    }

    const mlMatches = text.match(/[\u0D00-\u0D7F]/g) || [];
    const enMatches = text.match(/[a-zA-Z]/g) || [];
    const totalScriptChars = mlMatches.length + enMatches.length;
    const ratio = totalScriptChars > 0 ? mlMatches.length / totalScriptChars : 0;

    let type = 'english';
    if (ratio > 0.6) {
        type = 'malayalam';
    } else if (ratio > 0.05 || (mlMatches.length > 0 && enMatches.length > 0)) {
        type = 'mixed';
    }

    return {
        isMalayalam: mlMatches.length > 0,
        hasEnglish: enMatches.length > 0,
        malayalamCount: mlMatches.length,
        englishCount: enMatches.length,
        malayalamRatio: ratio,
        type,
    };
}

const ML_CHAR_MAP = {
    'അ': 'a', 'ആ': 'aa', 'ഇ': 'i', 'ഈ': 'ee', 'ഉ': 'u', 'ഊ': 'oo', 'ഋ': 'ri',
    'എ': 'e', 'ഏ': 'e', 'ഐ': 'ai', 'ഒ': 'o', 'ഓ': 'o', 'ഔ': 'au', 'അം': 'am',
    'ക': 'k', 'ഖ': 'kh', 'ഗ': 'g', 'ഘ': 'gh', 'ങ': 'ng',
    'ച': 'ch', 'ഛ': 'chh', 'ജ': 'j', 'ഝ': 'jh', 'ഞ': 'ny',
    'ട': 't', 'ഠ': 'th', 'ഡ': 'd', 'ഢ': 'dh', 'ണ': 'n',
    'ത': 'th', 'ഥ': 'th', 'ദ': 'd', 'ധ': 'dh', 'ന': 'n',
    'പ': 'p', 'ഫ': 'ph', 'ബ': 'b', 'ഭ': 'bh', 'മ': 'm',
    'യ': 'y', 'ര': 'r', 'ല': 'l', 'വ': 'v', 'ശ': 'sh',
    'ഷ': 'sh', 'സ': 's', 'ഹ': 'h', 'ള': 'l', 'ഴ': 'zh', 'റ': 'r',
    'ാ': 'aa', 'ി': 'i', 'ീ': 'ee', 'ു': 'u', 'ൂ': 'oo', 'ൃ': 'ri',
    'െ': 'e', 'േ': 'e', 'ൈ': 'ai', 'ൊ': 'o', 'ോ': 'o', 'ൌ': 'au', 'ൗ': 'au',
    '്': '', 'ം': 'm', 'ഃ': 'h',
    'ൽ': 'l', 'ൾ': 'l', 'ർ': 'r', 'ൻ': 'n', 'ൺ': 'n', 'ൿ': 'k',
};

/**
 * Convert Malayalam Unicode script to phonetic Manglish.
 * Essential when using browser speech engines that do not possess a native Malayalam voice,
 * preventing robotic character-by-character spelling errors.
 */
export function convertToPhoneticManglish(text) {
    if (!text || typeof text !== 'string') return '';
    let result = text;
    MALAYALAM_PHONETIC_PHRASES.forEach(({ pattern, replace }) => {
        result = result.replace(pattern, replace);
    });

    // If any Malayalam characters still remain, transliterate character-by-character
    if (/[\u0D00-\u0D7F]/.test(result)) {
        let out = '';
        const chars = Array.from(result);
        for (let i = 0; i < chars.length; i++) {
            const c = chars[i];
            if (ML_CHAR_MAP[c] !== undefined) {
                out += ML_CHAR_MAP[c];
                // Add inherent 'a' if consonant not followed by virama or matra
                const next = chars[i + 1];
                if (c >= 'ക' && c <= 'ഹ' && next !== '്' && (!next || next < 'ാ' || next > 'ൌ')) {
                    out += 'a';
                }
            } else {
                out += c;
            }
        }
        result = out;
    }

    return result;
}

/**
 * Clean markdown, emojis, code syntax, and format for human natural voice.
 * Also applies user-defined custom pronunciation dictionary substitutions.
 */
export function cleanForSpeech(rawText, options = {}) {
    if (!rawText || typeof rawText !== 'string') return '';

    let text = rawText.trim();
    const hasMl = isMalayalam(text);

    // 1. Strip Code blocks
    text = text.replace(/```[\s\S]*?```/g, hasMl ? ' കോഡ് ഭാഗം. ' : ' code block. ');
    text = text.replace(/`([^`]+)`/g, '$1');

    // 2. Strip Markdown Links: [Title](url) -> Title
    text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

    // 3. Strip raw URLs
    text = text.replace(/https?:\/\/\S+/gi, '');

    // 4. Strip Markdown Headers (#, ##, ###)
    text = text.replace(/^#{1,6}\s*(.+)$/gm, '$1. ');

    // 5. Strip Markdown Formatting (*italic*, **bold**, __bold__, _italic_, ~~strike~~)
    text = text.replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, '$1');

    // 6. Strip Markdown lists & bullet characters
    text = text.replace(/^\s*[-*+•]\s*/gm, '. ');
    text = text.replace(/^\s*\d+\.\s*/gm, '. ');

    // 7. Strip Emojis
    text = text.replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1FA00}-\u{1FAFF}]/gu, '');

    // 8. Replace technical symbols with verbal connectors
    text = text.replace(/->|=>/g, ' to ');
    text = text.replace(/\|/g, ', ');
    text = text.replace(/[\\\/]/g, ' ');

    // 9. Malayalam specific abbreviations
    if (hasMl) {
        MALAYALAM_ABBREVIATIONS.forEach(({ pattern, replace }) => {
            text = text.replace(pattern, replace);
        });
    }

    // 10. Technical acronym expansions
    TECHNICAL_ACRONYMS.forEach(({ pattern, speech, mlSpeech }) => {
        text = text.replace(pattern, hasMl && mlSpeech ? mlSpeech : speech);
    });

    // 11. Apply user-defined custom pronunciation dictionary
    try {
        const customDict = getCustomDictionary();
        Object.entries(customDict).forEach(([word, phonetic]) => {
            if (word && phonetic) {
                const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                text = text.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), phonetic);
            }
        });
    } catch { /* ignore */ }

    // 12. Punctuation smoothing
    text = text.replace(/([^\w\s.,!?:;])?\n+/g, '. ');
    text = text.replace(/\.{2,}/g, '.');
    text = text.replace(/,{2,}/g, ',');
    text = text.replace(/\s*([,.:;?!])\s*/g, '$1 ');
    text = text.replace(/\s+/g, ' ').trim();

    return text;
}

/**
 * Split text into natural sentence chunks
 */
export function splitIntoSpeechChunks(text, maxChunkLen = 160) {
    if (!text || typeof text !== 'string') return [];

    const rawSentences = text
        .split(/(?<=[.!?।\n])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

    const chunks = [];

    rawSentences.forEach((sentence) => {
        if (sentence.length <= maxChunkLen) {
            chunks.push(sentence);
        } else {
            const subParts = sentence.split(/(?<=[,;:—])\s+/);
            let current = '';

            subParts.forEach((part) => {
                if ((current + ' ' + part).trim().length <= maxChunkLen) {
                    current = (current + ' ' + part).trim();
                } else {
                    if (current) chunks.push(current);
                    current = part.trim();
                }
            });

            if (current) chunks.push(current);
        }
    });

    return chunks.length > 0 ? chunks : [text];
}
