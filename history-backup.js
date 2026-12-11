export const HISTORY_BACKUP_VERSION = 1;
const MAX_HISTORY_MESSAGES = 100;
const MAX_HISTORY_TEXT = 6000;
const MAX_BACKUP_CHARS = 1_000_000;
export function validateHistoryBackup(rawText, chatKeys, allowedSpeakers) {
 if(typeof rawText!=="string"||rawText.length>MAX_BACKUP_CHARS)throw new Error("Backup फ़ाइल 1 MB से बड़ी है या पढ़ी नहीं जा सकी।");
 let payload;try{payload=JSON.parse(rawText)}catch{throw new Error("Backup JSON सही नहीं है।")}
 if(!payload||typeof payload!=="object"||Array.isArray(payload)||payload.schemaVersion!==HISTORY_BACKUP_VERSION)throw new Error("यह FAMILY AI का समर्थित backup नहीं है।");
 if(!payload.chats||typeof payload.chats!=="object"||Array.isArray(payload.chats))throw new Error("Backup में chat history नहीं मिली।");
 const expected=[...chatKeys].sort(),actual=Object.keys(payload.chats).sort();
 if(expected.length!==actual.length||expected.some((key,index)=>key!==actual[index]))throw new Error("Backup में सभी परिवार चैट मौजूद नहीं हैं या अनजान चैट मिली है।");
 const clean={};for(const key of expected){const messages=payload.chats[key];if(!Array.isArray(messages)||messages.length>MAX_HISTORY_MESSAGES)throw new Error("Backup में किसी चैट का संदेश प्रारूप सही नहीं है।");
  clean[key]=messages.map(message=>{if(!message||typeof message!=="object"||Array.isArray(message)||!allowedSpeakers.has(message.who)||typeof message.text!=="string"||!message.text.trim()||message.text.length>MAX_HISTORY_TEXT)throw new Error("Backup में किसी संदेश का वक्ता या टेक्स्ट अमान्य है।");return {who:message.who,text:message.text};});
 }return clean;
}
