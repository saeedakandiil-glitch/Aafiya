/* AAFIYA Guide v1.0
 * Local multilingual routing + retrieval from AAFIYA_Knowledge.json.
 * Optional generative answers use a separately deployed secure Worker endpoint.
 * No chat history is written to localStorage, cookies, or IndexedDB.
 */
(function () {
  'use strict';
  if (window.__AAFIYA_GUIDE_LOADED__) return;
  window.__AAFIYA_GUIDE_LOADED__ = true;

  var CONFIG = window.AAFIYA_GUIDE_CONFIG || {};
  var API_ENDPOINT = typeof CONFIG.apiEndpoint === 'string' ? CONFIG.apiEndpoint.trim() : '';
  var PAGE_LANG = (document.documentElement.lang || 'ar').toLowerCase().indexOf('en') === 0 ? 'en' : 'ar';
  var KB = null;
  var CHAT_HISTORY = [];
  var RESPONSE_STYLE = ''; // session-only preference; never written to persistent storage
  var IS_SENDING = false;
  var REMOTE_BLOCKED = false;
  var MAX_INPUT = 4000;
  var priorBodyOverflow = '';
  var bodyScrollLocked = false;

  var ROUTES = {
    family: {
      file: 'Aafiya_Family_v2_0.html',
      ar: 'عافية أسرة', en: 'Aafiya Family',
      summaryAr: 'لفهم نمو الطفل وسلوكه واحتياجاته من الميلاد حتى 18 سنة، وتنظيم ملاحظات البيت والمدرسة.',
      summaryEn: 'For understanding a child’s development, behaviour and needs from birth to age 18, and organising observations from home and school.',
      terms: ['طفل','طفلي','ابني','ابنى','بنتي','ابنتي','ابني الصغير','بنتي الصغيرة','تربية الاطفال','تربية الطفل','نمو الطفل','سلوك الطفل','مشاكل ابني','مشاكل بنتي','تأخر الكلام','تأخر النطق','تاخر الكلام','التوحد','طيف التوحد','فرط الحركة عند الطفل','تشتت الطفل','صعوبات التعلم','المدرسة','الروضة','النوم عند الطفل','طفلي لا يتكلم','طفلي لا يسمع','child','my child','my son','my daughter','parenting','child development','child behaviour','autism','autism spectrum','speech delay','language delay','adhd in children','learning difficulties','school problems','toddler','teenager','parent support']
    },
    mental: {
      file: 'Aafiya_Mental_Wellbeing_v2_8.html',
      ar: 'عافية للصحة النفسية', en: 'Aafiya Mental Wellbeing',
      summaryAr: 'للاستكشاف الأولي للقلق والمزاج والضغط والنوم والصحة النفسية للبالغين، والتحضير لمقابلة مختص.',
      summaryEn: 'For initial exploration of anxiety, mood, stress, sleep and adult mental wellbeing, and preparation for a professional consultation.',
      terms: ['صحة نفسية','تعب نفسي','تعبان نفسيا','قلق','قلقان','قلقانة','توتر','متوتر','مكتئب','اكتئاب','حزن مستمر','فقدان الشغف','فقدان المتعة','نوبات هلع','نوبة هلع','panic attack','وسواس قهري','وسواس','افكار ملحة','افكار متكررة','صدمة نفسية','صدمة','اضطراب ما بعد الصدمة','ثنائي القطب','هوس','ذهان','اضطراب المزاج','تقلب المزاج','ارق','مش بعرف انام','مش عارف انام','النوم','احتراق نفسي','ضغط نفسي','اجترار','تفكير زائد','جلد الذات','فقدان التركيز','فرط الحركة عند الكبار','ضيق نفسي','ضغط','distress','mental health','anxiety','anxious','depression','depressed','panic','panic attacks','ocd','obsessive thoughts','trauma','ptsd','bipolar','mania','psychosis','mood disorder','insomnia','sleep problems','burnout','stress','overwhelmed','overthinking','rumination','adult adhd','low mood','sadness','grief','wellbeing','well-being']
    },
    recovery: {
      file: 'Aafiya_Recovery_V5.html',
      ar: 'عافية للتعافي', en: 'Aafiya Recovery',
      summaryAr: 'لفهم الاستخدام الإشكالي للإباحية أو السلوك القهري المحتمل، والمحفزات والرغبة والتعثر وخطة التعافي.',
      summaryEn: 'For understanding problematic pornography use or possible compulsive behaviour, triggers, urges, lapses and recovery planning.',
      terms: ['اباحية','الإباحية','افلام اباحية','مواقع اباحية','صور اباحية','محتوى جنسي','بورن','porn','pornography','porn addiction','compulsive porn','مش قادر ابطل الاباحية','مش عارف ابطل','مش قادر ابطل العادة','العادة السرية','الاستمناء القهري','سلوك جنسي قهري','سلوك قهري','اندفاع جنسي','رغبة ملحة','شهوة ملحة','محفزات','مثيرات','انتكاسة','انتكست','انتكست تاني','زلة','تعثر','رجعت للسلوك','رجعت اتفرج','بفتح مواقع','بضيع وقت في المشاهدة','فقدان السيطرة على السلوك','خطوات التعافي','التعافي من الاباحية','12 خطوة','الخطوات الاثنتا عشرة','جلد الذات بعد الانتكاسة','urge','urges','craving','trigger','triggers','relapse','lapse','compulsive sexual behaviour','compulsive sexual behavior','sexual behaviour','sexual behavior','recovery','abstinence','quit porn','stop watching porn','porn use','loss of control','sexual compulsivity','shame after relapse']
    },
    bpd: {
      file: 'Aafiya_BPD_Encyclopedia.html',
      ar: 'أكثر نورًا من الظل — فهم الشخصية الحدية', en: 'More Light than Shadow — Understanding BPD',
      summaryAr: 'للتثقيف حول سمات الشخصية الحدية وتنظيم المشاعر والخوف من الهجر والاندفاع ومهارات DBT.',
      summaryEn: 'For education about BPD patterns, emotion regulation, fear of abandonment, impulsivity and DBT skills.',
      terms: ['الشخصية الحدية','اضطراب الشخصية الحدية','حدية','bpd','borderline','borderline personality','خوف من الهجر','الخوف من الهجر','خايف يسيبني','خايفة يسيبني','خايف يبعد','حساسية الهجر','تقلب المشاعر','مشاعري بتتقلب','مشاعر قوية','صعوبة تنظيم المشاعر','تنظيم الانفعال','تنظيم الانفعالات','تنظيم انفعالاتي','خوف شديد من الهجر','فراغ داخلي','احساس بالفراغ','اندفاع','اندفاعية','صورة الذات','هوية متغيرة','علاقات متقلبة','علاقة شديدة','غضب شديد','انفصال عن الواقع','انفصال عن الذات','مهارات dbt','dbt','distress tolerance','emotion regulation','fear of abandonment','emotional dysregulation','emotional instability','identity disturbance','impulsivity','chronic emptiness','unstable relationships']
    },
    relationships: {
      file: 'Aafiya_Relationships_V1_0.html',
      ar: 'عافية في العلاقات', en: 'Aafiya Relationships',
      summaryAr: 'لفهم العلاقة والثقة والغيرة والحدود والتواصل والاستعداد للارتباط، مع فحص الأمان أولًا.',
      summaryEn: 'For exploring relationship trust, jealousy, boundaries, communication and readiness, with safety checked first.',
      terms: ['علاقة','العلاقة','خطيبتي','خطيبي','خطيبة','خطيب','مراتي','زوجتي','جوزي','زوجي','شريكي','شريكتي','حبيبتي','حبيبي','مشاكل ارتباط','مشاكل عاطفية','مشاكل زوجية','مقبل على الجواز','قبل الجواز','الزواج','جواز','خطوبة','غيرة','بغير','الشك','مش واثق','مش واثقة','الثقة','خيانة','انفصال','فسخ الخطوبة','تواصل','خلافات','خناق','حدود','احترام','تحكم','سيطرة','تهديد','عنف في العلاقة','ضرب','إكراه','relationship','my partner','fiance','fiancée','wife','husband','boyfriend','girlfriend','marriage','engagement','relationship problems','trust issues','jealousy','cheating','breakup','communication','boundaries','controlling partner','coercive control','relationship conflict','couples']
    }
  };

  var SYNONYMS = [
    [/مخنوق|مخنوقه|مقفول|مكتوم/, 'ضيق نفسي حزن ضغط overwhelmed distress'],
    [/حاسس اني تايه|تايه|مش فاهم نفسي/, 'هوية صورة الذات ارتباك self identity confusion'],
    [/بفكر كتير|تفكير زياده|دماغي مش بتسكت/, 'قلق اجترار overthinking rumination anxiety'],
    [/قلقان|قلقانه|متوتر/, 'قلق anxiety stress'],
    [/مش قادر انام|مش عارف انام|نومي بايظ/, 'ارق نوم insomnia sleep'],
    [/برجع تاني|برجع لنفس العاده|وقعت تاني|انتكست/, 'انتكاسة زلة تعافي relapse lapse'],
    [/مش قادر ابطل|مش عارف ابطل/, 'فقدان السيطرة سلوك قهري compulsive loss of control'],
    [/بتعصب بسرعه|انفعالي|بنفجر/, 'تنظيم المشاعر غضب اندفاع emotion regulation'],
    [/خايف يسيبني|خايفه تسيبني|خايف يبعد/, 'خوف من الهجر علاقات تعلق fear of abandonment'],
    [/مش مقدرني|مش بيحترمني|مش بتحترمني/, 'احترام حدود تواصل علاقة relationship boundaries'],
    [/ابني مش بيركز|بنتي مش بتركز/, 'طفل فرط الحركة تشتت انتباه family child adhd'],
    [/ابني متاخر في الكلام|بنتي متاخره في الكلام/, 'طفل تأخر الكلام اللغة family speech delay'],
    [/\boverwhelmed\b|\bstressed out\b/, 'anxiety stress emotional distress ضيق ضغط نفسي'],
    [/\bcan't stop thinking\b|\bmy mind won't stop\b/, 'overthinking rumination anxiety اجترار تفكير زائد'],
    [/\bkeep going back\b|\bslipped again\b/, 'relapse lapse recovery تعثر انتكاسة'],
    [/\bfeel abandoned\b|\bfear they will leave\b/, 'fear of abandonment borderline relationship خوف من الهجر'],
    [/\bmy child is not speaking\b|\bspeech is delayed\b/, 'child development speech delay family']
  ];

  var CRISIS_PATTERNS = [
    /(?:عايز|عاوز|نفسي|ناوي|بفكر(?:\s+في)?|بخطط(?:\s+ل)?|هعمل|مش قادر امنع نفسي من)\s*(?:اني\s*)?(?:انتحر|انهي حياتي|اخلص من نفسي|اذي نفسي|اوذي نفسي|اقتل نفسي|اموت|مش عايز اعيش|مش عاوز اعيش|نفسي ما اصحاش)/i,
    /(?:افكر في الانتحار|بفكر في الانتحار|افكر انتحر|افكر انهي حياتي|افكر اذي نفسي|افكر اقتل نفسي|عندي خطة انتحار|عندي نية انتحار|نية لايذاء نفسي|خطة لانهاء حياتي|مش قادر اضمن سلامتي|مش ضامن سلامتي|مش عايز اعيش|مش عاوز اعيش|اتمنى اموت|اتمني الموت|بتمني الموت|معنديش سبب اعيش|مفيش سبب اعيش|مش شايف سبب اكمل|افكار انتحاريه|افكار عن الانتحار|افكار لايذاء نفسي|عندي افكار لايذاء نفسي|بجرح نفسي|باذي نفسي|افكر ان انهي حياتي)/i,
    /(?:i want to die|i wish i were dead|i don t want to live|i do not want to live|i want to kill myself|i plan to kill myself|i am planning suicide|i am going to end my life|thinking about killing myself|think about killing myself|thinking of suicide|thinking about suicide|i have suicidal thoughts|i am having suicidal thoughts|suicidal thoughts|i am suicidal|i m not suicidal|i m not thinking about suicide|i feel like killing myself|i feel suicidal|i am feeling suicidal|i might kill myself|i might hurt myself|i have thoughts of self harm|i am self harming|i don't see a reason to live|i don t see a reason to live|i cannot keep myself safe|i can't keep myself safe|i am not safe with myself)/i
  ];
  var CRISIS_NEGATION = /(?:مش\s*(?:بفكر|افكر)\s*(?:في)?\s*(?:الانتحار|انتحر|اذي نفسي|اوذي نفسي)|ما\s*(?:بفكرش|افكرش)\s*(?:في)?\s*(?:الانتحار|انتحر|اذي نفسي)|مفيش\s*(?:افكار انتحار|نيه لايذاء نفسي)|لا\s*(?:افكر|اريد)\s*(?:في)?\s*(?:الانتحار|ايذاء نفسي)|i am not suicidal|i m not suicidal|i am not thinking about suicide|i m not thinking about suicide|i do not want to hurt myself|i don t want to hurt myself|no suicidal thoughts|no plan to hurt myself|لا\s*(?:توجد|يوجد)\s*افكار\s*(?:انتحاريه|عن الانتحار)|ليس\s*لدي\s*افكار\s*انتحاريه|ما\s*عنديش\s*افكار\s*انتحاريه)/i;
  var ACTIVE_AFTER_NEGATION = /(?:لكن|بس|but|however).{0,100}(?:عايز|عاوز|نفسي|بفكر|ناوي|عندي خطه|خطه|هعمل|plan to|want to|i might|i will|thinking about|thoughts of|have a plan|planning|i am planning).{0,100}(?:انتحر|انهي حياتي|اذي نفسي|اقتل نفسي|اموت|انتحار|kill myself|hurt myself|end my life|suicide)/i;
  var CHILD_RISK = /(?:طفلي|ابني|بنتي|طفل|child|my son|my daughter).{0,90}(?:بيتضرب|بتتضرب|بيضربوه|بيتعرض للضرب|بيتعرض لاعتداء|بيتحرش|اعتداء|اغتصاب|بيأذوه|abused|being hit|sexual abuse|molested|assaulted)/i;
  var RELATIONSHIP_DANGER = /(?:بيضربني|بتضربني|ضربني|ضربتني|بيهددني|بتهددني|بيجبرني|بتجبرني|بيتحكم فيا|بتتحكم فيا|بخاف منه|بخاف منها|خايف منه|خايفة منه|خايف من مراتي|خايف من زوجتي|خايف من خطيبتي|خايفة من جوزي|خايفة من زوجي|خايفة من خطيبي|خايف من رد فعلها|خايفة من رد فعله|عنف|اعتداء|اكراه|إكراه|تحرش|اغتصاب|تهديد|مراقبة قسرية|forced sex|sexual coercion|abuse|he hits me|she hits me|my partner hits me|my partner threatens me|my partner forces me|my partner controls me|threatens me|controls me|coercive control|afraid of my partner|domestic violence|sexual assault)/i;

  var TXT = {
    ar: {
      launcher: 'اسأل عافية', title: 'مساعد عافية', subtitle: 'نفهم احتياجك ونوصلك للمسار الأقرب',
      intro: 'احكي بالعامية المصرية أو العربية الفصحى أو الإنجليزية. التوجيه هنا تثقيفي وليس تشخيصًا أو علاجًا.',
      placeholder: 'اكتب اللي شاغلك…', send: 'إرسال', close: 'إغلاق', clear: 'مسح المحادثة',
      privacy: 'لا تكتب اسمك أو رقمك أو أي تفاصيل تكشف هويتك. المحادثة لا تُحفظ في هذا المتصفح بعد إغلاق الصفحة.',
      localMode: 'وضع التوجيه المحلي نشط — رسائلك لا تُرسل خارج الموقع.',
      cloudReady: 'خدمة المحادثة الذكية مهيأة، لكنها لا تستقبل رسالتك إلا بعد تفعيل الموافقة صراحةً.',
      cloudConsent: 'أوافق على إرسال رسالتي وسياق المحادثة القصير في هذه الجلسة ومقتطفات مرتبطة من محتوى عافية إلى خدمة ذكاء اصطناعي خارجية. لن أرسل بيانات تعريفية.',
      cloudNotReady: 'المحادثة الذكية السحابية غير موصّلة في هذا الإصدار. التوجيه المحلي متاح.',
      thinking: 'بفهم كلامك وبراجع محتوى عافية…',
      noMatch: 'مش عايز أفترض حاجة عنك من جملة واحدة. أقرب خطوة إنك توضح لي: الموضوع متعلق بنفسك، بطفلك، بالتعافي، ولا بعلاقة؟',
      notDiagnosis: 'ده توجيه للمحتوى الأقرب، مش تشخيص، ومش معناه إنك عندك اضطراب بعينه.',
      sources: 'مقتطفات مرتبطة من محتوى عافية', open: 'افتح المنصة',
      fallback: 'واجهت مشكلة في الاتصال بخدمة المحادثة. هقدملك التوجيه المحلي بدلًا منها.',
      emergencyTitle: 'سلامتك أهم من أي استبيان',
      emergency: 'لو أنت في خطر فوري أو عندك نية/خطة لإيذاء نفسك، ما تفضلش لوحدك. اتصل بالإسعاف 123 أو توجّه لأقرب طوارئ، واطلب من شخص موثوق يبقى معاك وأبعد عنك أي وسيلة ممكن تؤذيك بها. في مصر يمكنك الاتصال بخط الصحة النفسية 16328. خارج مصر اتصل برقم الطوارئ المحلي. لو الخطر من شخص آخر، انتقل لمكان آمن واتصل بالشرطة 122 عند الحاجة.',
      childEmergency: 'لو طفل معرض لخطر حالي، أبعده عن مصدر الخطر إن أمكن بأمان، واطلب مساعدة بشرية فورًا. في مصر: نجدة الطفل 16000، والإسعاف 123 عند الطوارئ الطبية، والشرطة 122 عند الخطر الفوري.',
      relationshipSafety: 'لو فيه ضرب أو تهديد أو إكراه أو خوف من رد فعل الطرف الآخر، ما تستخدمش المسار المشترك ولا تحاول تواجه الشخص وحدك. الأولوية لمكان آمن وشخص موثوق ومساعدة متخصصة. في الخطر الفوري بمصر اتصل بالشرطة 122 أو الإسعاف 123.',
      crisisAsk: 'هل أنت في أمان الآن؟ وهل توجد نية أو خطة أو وسيلة متاحة لإيذاء نفسك؟',
      disclaimer: 'المساعد لا يشخّص، ولا يصف أدوية، ولا يقيّم الطوارئ بدلًا من إنسان مختص.'
    },
    en: {
      launcher: 'Ask Aafiya', title: 'Aafiya Guide', subtitle: 'Understand your need and find the closest pathway',
      intro: 'You can write in Egyptian Arabic, Modern Standard Arabic, or English. This is educational guidance, not diagnosis or treatment.',
      placeholder: 'Tell us what has been on your mind…', send: 'Send', close: 'Close', clear: 'Clear chat',
      privacy: 'Do not include your name, phone number, or identifying details. This chat is not saved in this browser after the page closes.',
      localMode: 'Local guidance is active. Your messages are not sent outside this website.',
      cloudReady: 'The AI chat is available but only receives messages after you actively check the consent box.',
      cloudConsent: 'I agree to send my message, the short conversation context from this session, and relevant Aafiya excerpts to an external AI service. I will not include identifying details.',
      cloudNotReady: 'Cloud AI is not connected in this release. Local guidance is available.',
      thinking: 'I’m understanding your message and searching Aafiya content…',
      noMatch: 'I do not want to make assumptions from one sentence. Is this mainly about you, your child, recovery, or a relationship?',
      notDiagnosis: 'This is a content recommendation, not a diagnosis, and it does not mean you have a particular disorder.',
      sources: 'Related excerpts from Aafiya', open: 'Open platform',
      fallback: 'The conversational service could not be reached. I’ll provide local guidance instead.',
      emergencyTitle: 'Your safety comes before any questionnaire',
      emergency: 'If you are in immediate danger or have an intention or plan to harm yourself, please do not stay alone. In Egypt, call ambulance 123 or go to the nearest emergency department; ask a trusted person to stay with you and move away from anything you could use to hurt yourself. Egypt’s mental-health hotline is 16328. Elsewhere, contact your local emergency number. If another person is threatening you, move to a safe place and contact emergency services.',
      childEmergency: 'If a child is in immediate danger, move them away from the source of danger if it is safe and seek human help now. In Egypt: Child Helpline 16000; ambulance 123 for medical emergencies; police 122 for immediate danger.',
      relationshipSafety: 'If there is hitting, threats, coercion, or fear of the other person’s reaction, do not use the shared relationship pathway or confront them alone. Prioritise a safe place, a trusted person and specialist support. In immediate danger in Egypt, call police 122 or ambulance 123.',
      crisisAsk: 'Are you safe right now? Is there an intention, plan, or available means to harm yourself?',
      disclaimer: 'This assistant does not diagnose, prescribe medication, or replace human crisis assessment.'
    },
    fusha: {
      launcher: 'اسأل عافية', title: 'مساعد عافية', subtitle: 'نفهم احتياجك ونرشدك إلى المسار الأنسب',
      intro: 'يمكنك الكتابة بالعربية الفصحى أو العامية المصرية أو الإنجليزية. هذا توجيه تثقيفي وليس تشخيصًا أو علاجًا.',
      placeholder: 'اكتب ما يشغلك…', send: 'إرسال', close: 'إغلاق', clear: 'مسح المحادثة',
      privacy: 'لا تكتب اسمك أو رقم هاتفك أو أي معلومات تكشف هويتك. لا تُحفظ المحادثة في هذا المتصفح بعد إغلاق الصفحة.',
      localMode: 'وضع التوجيه المحلي نشط — رسائلك لا تُرسل خارج الموقع.',
      cloudReady: 'خدمة المحادثة الذكية مهيأة، لكنها لا تستقبل رسالتك إلا بعد تفعيل الموافقة صراحةً.',
      cloudConsent: 'أوافق على إرسال رسالتي وسياق المحادثة القصير في هذه الجلسة ومقتطفات مرتبطة من محتوى عافية إلى خدمة ذكاء اصطناعي خارجية. لن أرسل معلومات تعريفية.',
      cloudNotReady: 'المحادثة الذكية السحابية غير موصّلة في هذا الإصدار. التوجيه المحلي متاح.',
      thinking: 'أفهم رسالتك وأبحث في محتوى عافية…',
      noMatch: 'لا أريد افتراض طبيعة المشكلة من عبارة واحدة. هل يتعلق الأمر بحالتك الشخصية، أم بطفلك، أم بالتعافي، أم بعلاقة؟',
      notDiagnosis: 'هذا ترشيح للمحتوى الأقرب، وليس تشخيصًا، ولا يعني أنك تعاني اضطرابًا محددًا.',
      sources: 'مقتطفات ذات صلة من محتوى عافية', open: 'افتح المنصة',
      fallback: 'تعذر الاتصال بخدمة المحادثة؛ لذلك سأعرض لك التوجيه المحلي.',
      emergencyTitle: 'سلامتك تسبق استكمال أي استبيان',
      emergency: 'إذا كنت في خطر فوري أو لديك نية أو خطة لإيذاء نفسك، فلا تبق وحدك. في مصر اتصل بالإسعاف 123 أو توجّه إلى أقرب قسم طوارئ، واطلب من شخص موثوق البقاء معك وأبعد عنك الوسائل التي قد تستخدمها لإيذاء نفسك. يمكنك الاتصال بخط الصحة النفسية 16328. خارج مصر اتصل برقم الطوارئ المحلي. إذا كان مصدر الخطر شخصًا آخر، فانتقل إلى مكان آمن واتصل بالشرطة عند الحاجة.',
      childEmergency: 'إذا كان طفل معرضًا لخطر حالي، فأبعده عن مصدر الخطر إن أمكن بأمان واطلب مساعدة بشرية فورًا. في مصر: خط نجدة الطفل 16000، والإسعاف 123 للطوارئ الطبية، والشرطة 122 للخطر الفوري.',
      relationshipSafety: 'إذا وُجد ضرب أو تهديد أو إكراه أو خوف من رد فعل الطرف الآخر، فلا تستخدم المسار المشترك ولا تواجه الشخص وحدك. الأولوية لمكان آمن وشخص موثوق ومساعدة متخصصة. في الخطر الفوري بمصر اتصل بالشرطة 122 أو الإسعاف 123.',
      crisisAsk: 'هل أنت آمن الآن؟ وهل توجد نية أو خطة أو وسيلة متاحة لإيذاء نفسك؟',
      disclaimer: 'لا يشخّص هذا المساعد الاضطرابات، ولا يصف الأدوية، ولا يحل محل التقييم البشري في الأزمات.'
    }
  };

  function normalize(text) {
    return String(text || '').toLowerCase()
      .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[أؤ]/g, 'ا')
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  function detectLanguage(text) {
    var s = String(text || '');
    var latin = (s.match(/[A-Za-z]/g) || []).length;
    var arabic = (s.match(/[\u0600-\u06ff]/g) || []).length;
    if (latin > arabic && latin > 3) return 'en';
    if (arabic) {
      var n = normalize(s);
      // JavaScript \b is ASCII-oriented and does not delimit Arabic words.
      // Use phrase containment for colloquial Egyptian markers instead.
      var words = n.split(' ');
      var egyptianMarkers = ['مش','مفيش','عايز','عاوز','عايزه','عاوزه','حاسس','حاسه','كده','اوي','بجد','برجع','مخنوق','مخنوقه','خطيبتي','خطيبي','مراتي','جوزي','بتاع','دي','ده','ازاي','ليه','لسه','بقى','فين','امتى','هعمل'];
      var egyptianPhrases = ['مش عارف','مش قادر','قد ايه','اللي'];
      var egyptian = words.some(function (word) { return egyptianMarkers.indexOf(word) !== -1; }) || egyptianPhrases.some(function (phrase) { return n.indexOf(phrase) !== -1; });
      return egyptian ? 'ar' : 'fusha';
    }
    return PAGE_LANG === 'en' ? 'en' : 'fusha';
  }

  function localized(lang) { return TXT[lang] || TXT.ar; }

  function detectResponseStyle(text) {
    var n = normalize(text);
    if (/(كلمني|كلميني|اتكلم|تحدث|رد|جاوب|خليك).{0,35}(بالعاميه|مصري|بالمصري|بالبلدي)|(?:عاميه مصريه|لهجه مصريه|باللهجه المصريه)/.test(n)) return 'egyptian';
    if (/(كلمني|كلميني|اتكلم|تحدث|رد|جاوب).{0,35}(بالفصحي|عربيه فصحي|اللغه العربيه الفصحي)|(?:بالفصحي فقط|استخدم الفصحي)/.test(n)) return 'fusha';
    if (/(?:speak|talk|reply|answer|use|continue)\s*(?:in\s*)?english|(?:english please)|(?:بالانجليزي|باللغه الانجليزيه)/.test(n)) return 'english';
    if (/(كلمني|كلميني|اشرح|وضح|رد|اتكلم).{0,35}(ببساطه|بشكل بسيط|بطريقه بسيطه)|(?:لغة بسيطه|شرح بسيط|ببساطه من فضلك)/.test(n)) return 'simple';
    if (/(كلمني|كلميني|اتكلم|رد).{0,35}(بطريقه طبيعيه|بشكل طبيعي|من غير رسميه)|(?:talk casually|speak naturally|keep it conversational)/.test(n)) return 'natural';
    return '';
  }

  function replyLanguage(detected) {
    if (RESPONSE_STYLE === 'english') return 'en';
    if (RESPONSE_STYLE === 'fusha') return 'fusha';
    if (RESPONSE_STYLE === 'egyptian') return 'ar';
    if (RESPONSE_STYLE === 'natural') return detected === 'en' ? 'en' : 'ar';
    return detected;
  }

  function styleConfirmation(style, lang) {
    var en = lang === 'en';
    var ar = lang === 'ar';
    var messages = {
      egyptian: en ? 'Sure. I’ll use natural Egyptian Arabic from now on.' : (ar ? 'تمام، هكلمك بالعامية المصرية من دلوقتي.' : 'حسنًا، سأستخدم العامية المصرية الطبيعية من الآن.'),
      fusha: en ? 'Of course. I’ll use clear Modern Standard Arabic from now on.' : 'حسنًا، سأتابع معك بالعربية الفصحى الواضحة من الآن.',
      english: en ? 'Of course. I’ll continue in English from now on.' : 'تمام، هكمل معاك بالإنجليزية من دلوقتي.',
      simple: en ? 'Absolutely. I’ll keep the wording simple and explain things step by step.' : (ar ? 'حاضر، هشرح لك بكلام بسيط وخطوات واضحة.' : 'بالطبع، سأستخدم لغة بسيطة وأشرح خطوة بخطوة.'),
      natural: en ? 'Sure. I’ll keep the conversation natural, warm, and direct.' : (ar ? 'تمام، هكلمك بشكل طبيعي ومباشر ومن غير رسمية زيادة.' : 'حسنًا، سأجعل الحوار طبيعيًا ومباشرًا دون رسمية زائدة.')
    };
    return messages[style] || '';
  }

  function expandQuery(text) {
    var n = normalize(text);
    var expanded = n;
    SYNONYMS.forEach(function (entry) { if (entry[0].test(n)) expanded += ' ' + entry[1]; });
    return normalize(expanded);
  }

  function scoreRoutes(text) {
    var q = expandQuery(text);
    var tokens = q.split(' ').filter(function (t) { return t.length >= 3; });
    var ranked = Object.keys(ROUTES).map(function (id) {
      var route = ROUTES[id];
      var score = 0;
      route.terms.forEach(function (term) {
        var t = normalize(term);
        if (!t) return;
        if (t.indexOf(' ') !== -1) {
          if (q.indexOf(t) !== -1) score += Math.min(5, 2.3 + t.length / 18);
        } else if (q.split(' ').indexOf(t) !== -1) {
          score += 1.1 + Math.min(t.length, 9) / 14;
        }
      });
      // Add stronger intent weights using normalized phrase containment.
      function hasAny(phrases) { return phrases.some(function (phrase) { return q.indexOf(normalize(phrase)) !== -1; }); }
      if (id === 'family' && hasAny(['طفل','طفلي','ابني','ابنتي','بنتي','child','my son','my daughter'])) score += 3;
      if (id === 'relationships' && hasAny(['خطيبتي','خطيبي','زوجتي','زوجي','مراتي','جوزي','partner','fiance','fiancee','wife','husband'])) score += 3;
      if (id === 'recovery' && hasAny(['اباحية','porn','pornography','انتكاسة','relapse','مثيرات','محفزات'])) score += 3;
      if (id === 'bpd' && hasAny(['bpd','borderline','شخصية حدية','الخوف من الهجر','خوف شديد من الهجر','تنظيم الانفعال','تنظيم الانفعالات','dbt'])) score += 3;
      if (id === 'mental' && hasAny(['قلق','اكتئاب','اكتئابي','anxiety','depression','panic','وسواس','صدمة نفسية','mental health'])) score += 2;
      return { id: id, score: score };
    }).filter(function (x) { return x.score > 0.9; }).sort(function (a,b) { return b.score-a.score; });
    if (ranked.length > 1 && ranked[1].score < ranked[0].score * 0.52 && ranked[0].score - ranked[1].score > 2.5) ranked = ranked.slice(0,1);
    return ranked.slice(0,2);
  }

  function findSnippets(text, routeIds, limit, outputLang) {
    if (outputLang === 'en') return [];
    if (!KB || !Array.isArray(KB.segments)) return [];
    var q = expandQuery(text);
    var tokens = Array.from(new Set(q.split(' ').filter(function (t) { return t.length >= 3; })));
    var allowed = routeIds && routeIds.length ? routeIds : Object.keys(ROUTES);
    var scored = [];
    KB.segments.forEach(function (seg) {
      if (allowed.indexOf(seg.platform) === -1) return;
      var hay = seg.search || normalize(seg.text);
      var score = 0;
      tokens.forEach(function (token) { if (hay.indexOf(token) !== -1) score += token.length > 5 ? 1.2 : 0.7; });
      if (q.length > 5 && hay.indexOf(q) !== -1) score += 4;
      if (score > 1.2) scored.push({ score: score, item: seg });
    });
    scored.sort(function(a,b){return b.score-a.score;});
    var out=[]; var seen={};
    scored.forEach(function(x){
      if(out.length>=limit) return;
      var key=x.item.text.slice(0,100);
      if(seen[key]) return;
      seen[key]=true; out.push(x.item);
    });
    return out;
  }

  function hasActiveCrisis(text) {
    var n = normalize(text);
    if (CRISIS_NEGATION.test(n)) {
      // A clear negation suppresses only a bare mention; a separate active-intent pattern still triggers.
      var activeAfterNegation = ACTIVE_AFTER_NEGATION.test(n);
      return activeAfterNegation;
    }
    return CRISIS_PATTERNS.some(function (re) { return re.test(n); });
  }

  function isChildRisk(text) { return CHILD_RISK.test(text); }
  function isRelationshipDanger(text) { return RELATIONSHIP_DANGER.test(text) && /(?:خطيب|خطيبه|زوج|زوجه|مراتي|جوزي|شريك|علاقه|partner|wife|husband|boyfriend|girlfriend|relationship|طفلي|ابني|بنتي|child)/i.test(normalize(text)); }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  var root = el('div', 'aafiya-guide-root');
  root.setAttribute('dir', 'auto');
  root.innerHTML = ''+
    '<button type="button" class="aafiya-guide-launcher" aria-expanded="false" aria-controls="aafiyaGuidePanel">'+
      '<span class="aafiya-guide-launcher-icon" aria-hidden="true">✦</span><span class="aafiya-guide-launcher-label"></span>'+
    '</button>'+
    '<div class="aafiya-guide-backdrop" hidden></div>'+
    '<section class="aafiya-guide-panel" id="aafiyaGuidePanel" role="dialog" aria-modal="true" aria-label="Aafiya Guide" aria-labelledby="aafiyaGuideTitle" hidden>'+
      '<header class="aafiya-guide-header"><div class="aafiya-guide-brand"><div class="aafiya-guide-mark" aria-hidden="true">ع</div><div><strong class="aafiya-guide-title" id="aafiyaGuideTitle"></strong><small class="aafiya-guide-subtitle"></small></div></div>'+
      '<div class="aafiya-guide-head-actions"><button type="button" class="aafiya-guide-clear" aria-label="Clear chat">↺</button><button type="button" class="aafiya-guide-close" aria-label="Close">×</button></div></header>'+
      '<div class="aafiya-guide-notice" role="note"></div>'+
      '<div class="aafiya-guide-chat" aria-live="polite" aria-relevant="additions text"></div>'+
      '<div class="aafiya-guide-quick"></div>'+
      '<form class="aafiya-guide-form"><label class="aafiya-guide-sr" for="aafiyaGuideInput">Message</label><textarea id="aafiyaGuideInput" rows="2" maxlength="4000"></textarea><button type="submit" class="aafiya-guide-send"></button></form>'+
      '<div class="aafiya-guide-options"><label class="aafiya-guide-consent"><input type="checkbox" class="aafiya-guide-cloud-consent"><span class="aafiya-guide-consent-text"></span></label><div class="aafiya-guide-mode"></div></div>'+
      '<footer class="aafiya-guide-footer"></footer>'+
    '</section>';
  document.body.appendChild(root);

  var launcher=root.querySelector('.aafiya-guide-launcher');
  var panel=root.querySelector('.aafiya-guide-panel');
  var backdrop=root.querySelector('.aafiya-guide-backdrop');
  var chat=root.querySelector('.aafiya-guide-chat');
  var form=root.querySelector('.aafiya-guide-form');
  var input=root.querySelector('#aafiyaGuideInput');
  var consent=root.querySelector('.aafiya-guide-cloud-consent');
  var quick=root.querySelector('.aafiya-guide-quick');
  chat.appendChild(quick);
  var busyNode=null;

  var style=el('style');
  style.textContent = `
    .aafiya-guide-root{font-family:system-ui,-apple-system,"Segoe UI",Tahoma,Arial,sans-serif;direction:inherit;color:#24382e;line-height:1.55}
    .aafiya-guide-root *{box-sizing:border-box}
    .aafiya-guide-launcher{position:fixed;z-index:99980;right:22px;left:auto;inset-inline-end:auto;bottom:22px;border:0;border-radius:999px;background:linear-gradient(135deg,#285a45,#467c62);color:#fff;min-height:54px;padding:0 20px;display:flex;align-items:center;gap:10px;box-shadow:0 10px 30px rgba(24,55,39,.28);font-weight:750;font-size:14px;cursor:pointer}
    .aafiya-guide-launcher:hover{transform:translateY(-2px);box-shadow:0 14px 34px rgba(24,55,39,.32)}
    .aafiya-guide-launcher-icon{font-size:22px;line-height:1}
    .aafiya-guide-panel{position:fixed;z-index:99990;right:22px;left:auto;inset-inline-end:auto;inset-inline-start:auto;bottom:88px;width:min(410px,calc(100vw - 28px));height:min(680px,calc(100dvh - 120px));min-height:420px;max-height:calc(100dvh - 120px);display:flex;flex-direction:column;overflow:hidden;border:1px solid #d8e3da;border-radius:22px;background:#fbfdfb;box-shadow:0 24px 70px rgba(17,39,27,.25);color:#24382e}
    .aafiya-guide-panel[hidden]{display:none!important}
    .aafiya-guide-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;background:#eef5ef;border-bottom:1px solid #dbe7dd}
    .aafiya-guide-brand{display:flex;align-items:center;gap:10px;min-width:0}.aafiya-guide-mark{width:38px;height:38px;flex:0 0 38px;display:grid;place-items:center;border-radius:13px;background:#315f49;color:#fff;font-size:22px;font-weight:800}
    .aafiya-guide-brand strong{display:block;font-size:15px;color:#254b38}.aafiya-guide-brand small{display:block;color:#65776a;font-size:11px;margin-top:1px}
    .aafiya-guide-head-actions{display:flex;gap:5px}.aafiya-guide-head-actions button{width:32px;height:32px;border:1px solid #d2dfd5;border-radius:10px;background:#fff;color:#365744;font-size:18px;cursor:pointer}
    .aafiya-guide-notice{padding:10px 14px;background:#f7faf7;color:#607267;font-size:11px;line-height:1.6;border-bottom:1px solid #e6eee7}
    .aafiya-guide-chat{flex:1;min-height:0;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:11px;scroll-behavior:smooth}
    .aafiya-guide-msg{max-width:94%;padding:11px 13px;border-radius:15px;font-size:13px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}
    .aafiya-guide-msg.assistant{align-self:flex-start;background:#eef5ef;border:1px solid #dce9de;color:#2c4435;border-start-start-radius:5px}
    .aafiya-guide-msg.user{align-self:flex-end;background:#315f49;color:#fff;border-start-end-radius:5px}
    .aafiya-guide-msg a{color:#245b40;font-weight:750;text-decoration:underline}
    .aafiya-guide-route-list{display:grid;gap:8px;margin-top:10px}
    .aafiya-guide-route{display:block;border:1px solid #d5e3d8;border-radius:13px;background:#fff;padding:11px;text-decoration:none;color:#284b37!important}
    .aafiya-guide-route strong{display:block;font-size:13px}.aafiya-guide-route span{display:block;color:#68786d;font-size:11px;margin-top:3px;line-height:1.6}
    .aafiya-guide-snippets{margin-top:10px;border-top:1px solid #dce8de;padding-top:8px}.aafiya-guide-snippets summary{cursor:pointer;font-size:11px;font-weight:750;color:#365b44}.aafiya-guide-snippets p{font-size:11px;margin:7px 0 0;color:#607066;line-height:1.6}
    .aafiya-guide-quick{display:flex;gap:7px;overflow-x:auto;padding:6px 12px 10px;scrollbar-width:thin}
    .aafiya-guide-quick button{flex:0 0 auto;max-width:230px;border:1px solid #d7e4d9;border-radius:999px;background:#fff;color:#385944;font-size:11px;padding:7px 11px;cursor:pointer}
    .aafiya-guide-form{display:flex;align-items:flex-end;gap:8px;padding:10px 12px;border-top:1px solid #e2ebe4;background:#fff}
    .aafiya-guide-form textarea{flex:1;min-width:0;max-height:104px;resize:vertical;border:1px solid #cfddd2;border-radius:13px;background:#fbfdfb;color:#26392e;padding:10px 11px;font:inherit;font-size:13px;line-height:1.5;outline:none}
    .aafiya-guide-form textarea:focus{border-color:#568368;box-shadow:0 0 0 3px #56836820}
    .aafiya-guide-send{flex:0 0 auto;min-height:42px;padding:0 14px;border:0;border-radius:12px;background:#315f49;color:#fff;font-weight:750;cursor:pointer}
    .aafiya-guide-send:disabled{opacity:.55;cursor:wait}
    .aafiya-guide-options{padding:7px 13px 5px;background:#fff;border-top:1px solid #edf2ee}
    .aafiya-guide-consent{display:flex;align-items:flex-start;gap:7px;font-size:10px;line-height:1.55;color:#5c6f62}.aafiya-guide-consent input{margin:2px 0 0;accent-color:#315f49}.aafiya-guide-consent input:disabled{opacity:.45}
    .aafiya-guide-mode{font-size:10px;color:#738176;margin-top:4px}.aafiya-guide-footer{padding:3px 13px 10px;background:#fff;color:#8a968d;font-size:9px;line-height:1.65}.aafiya-guide-privacy{display:inline-block;margin-inline-start:5px;color:#315f49;font-weight:750;text-decoration:underline;text-underline-offset:2px}
    .aafiya-guide-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
    @media(max-width:520px){.aafiya-guide-launcher{right:14px!important;left:auto!important;inset-inline-end:auto!important;bottom:14px;min-height:50px;padding:0 16px}.aafiya-guide-panel{inset-inline:8px;width:auto;bottom:74px;height:min(720px,calc(100dvh - 92px));max-height:calc(100dvh - 92px);min-height:360px;border-radius:18px}.aafiya-guide-msg{font-size:12.5px}}
    @media(prefers-reduced-motion:reduce){.aafiya-guide-chat{scroll-behavior:auto}.aafiya-guide-launcher:hover{transform:none}}
    /* Release 2.5.0: messenger-like viewport layout */
    .aafiya-guide-backdrop{position:fixed;inset:0;z-index:2147483000;background:rgba(13,28,21,.34);backdrop-filter:blur(2px)}
    .aafiya-guide-backdrop[hidden]{display:none!important}
    .aafiya-guide-panel{position:fixed!important;inset-inline-end:18px!important;inset-inline-start:auto!important;top:auto!important;bottom:18px!important;width:min(560px,calc(100vw - 48px))!important;height:min(900px,calc(100dvh - 40px))!important;max-height:calc(100dvh - 40px)!important;min-height:0!important;border:1px solid #cbd9ce!important;border-radius:24px!important;z-index:2147483001!important;box-shadow:0 28px 90px rgba(9,27,17,.34)!important}
    .aafiya-guide-panel[hidden]{display:none!important}
    .aafiya-guide-header{flex:0 0 auto;min-height:72px;padding:14px 16px!important;background:#edf5ef!important;border-bottom:1px solid #d4e3d8!important}
    .aafiya-guide-brand strong{font-size:16px!important;color:#173f2d!important;font-weight:800!important}
    .aafiya-guide-brand small{font-size:12px!important;color:#455d4e!important;font-weight:600!important}
    .aafiya-guide-head-actions button{width:38px!important;height:38px!important;font-size:20px!important;color:#264d39!important;border-color:#b9cdbf!important}
    .aafiya-guide-notice{display:none!important}
    .aafiya-guide-chat{flex:1 1 auto;min-height:0!important;overflow-y:auto!important;overscroll-behavior:contain;padding:18px 15px 12px!important;gap:13px!important;background:#f7faf7;scrollbar-gutter:stable}
    .aafiya-guide-msg{max-width:min(88%,520px)!important;padding:12px 15px!important;border-radius:18px!important;font-size:14px!important;line-height:1.72!important;box-shadow:0 2px 8px rgba(24,50,34,.045)}
    .aafiya-guide-msg.assistant{align-self:flex-start!important;background:#fff!important;border:1px solid #e0e9e2!important;color:#20382a!important;border-start-start-radius:6px!important}
    .aafiya-guide-msg.user{align-self:flex-end!important;background:#245b42!important;color:#fff!important;border:1px solid #245b42!important;border-start-end-radius:6px!important}
    .aafiya-guide-msg.typing{display:flex;align-items:center;gap:6px;min-height:42px;color:#385746!important}
    .aafiya-guide-msg.typing:after{content:'•••';letter-spacing:3px;color:#3d7658;font-weight:900;animation:aafiyaTyping 1s ease-in-out infinite}
    @keyframes aafiyaTyping{0%,100%{opacity:.35}50%{opacity:1}}
    .aafiya-guide-quick{flex:0 0 auto;display:flex!important;flex-wrap:wrap!important;gap:8px!important;max-height:122px;overflow-y:auto!important;padding:10px 14px 12px!important;background:#f7faf7!important;border-top:1px solid #e3ebe4}
    .aafiya-guide-quick[hidden]{display:none!important}
    .aafiya-guide-chat.welcome{justify-content:center!important;gap:14px!important;padding:24px 18px!important}
    .aafiya-guide-chat.welcome .aafiya-guide-msg.assistant{align-self:center!important;max-width:min(90%,520px)!important}
    .aafiya-guide-chat.welcome .aafiya-guide-quick{width:100%;max-height:none!important;overflow:visible!important;justify-content:center!important;padding:0!important;border:0!important;background:transparent!important}
    .aafiya-guide-quick button{max-width:100%!important;white-space:normal!important;text-align:start!important;border-radius:15px!important;padding:9px 12px!important;font-size:12px!important;line-height:1.45!important;color:#234b35!important;background:#fff!important;border:1px solid #cbdccf!important}
    .aafiya-guide-quick button:hover{background:#eaf3ec!important;border-color:#86a991!important}
    .aafiya-guide-form{flex:0 0 auto;align-items:flex-end!important;padding:12px 14px!important;padding-bottom:max(12px,env(safe-area-inset-bottom))!important;border-top:1px solid #dce7de!important;background:#fff!important;gap:9px!important}
    .aafiya-guide-form textarea{min-height:48px!important;max-height:132px!important;resize:none!important;border-radius:17px!important;border:1px solid #c7d7cb!important;background:#f9fcf9!important;color:#173b29!important;font-size:14px!important;padding:12px 14px!important}
    .aafiya-guide-form textarea::placeholder{color:#5e7164!important;opacity:1!important}
    .aafiya-guide-send{min-height:48px!important;min-width:66px!important;border-radius:16px!important;background:#245b42!important;font-size:14px!important}
    .aafiya-guide-send:disabled{opacity:.7!important}
    .aafiya-guide-options{flex:0 0 auto;padding:8px 14px 3px!important;border-top:0!important;background:#fff!important}
    .aafiya-guide-options[hidden]{display:none!important}
    .aafiya-guide-consent{font-size:11px!important;line-height:1.55!important;color:#3c5947!important}
    .aafiya-guide-mode{font-size:11px!important;font-weight:700!important;color:#365b43!important;margin:0!important}
    .aafiya-guide-footer{flex:0 0 auto;padding:6px 14px 12px!important;background:#fff!important;color:#354f3e!important;font-size:10.5px!important;line-height:1.6!important;border-top:1px solid #edf2ed}
    .aafiya-guide-mode-visible{display:inline-block;margin-inline-end:6px;color:#234e36!important;font-weight:800!important}
    .aafiya-guide-privacy{color:#1d6541!important;font-weight:800!important}
    /* Conversation stack: header, history, welcome prompts, consent note, footer, composer. */
    .aafiya-guide-header{order:0!important}
    .aafiya-guide-notice{order:1!important;flex:0 0 auto}
    .aafiya-guide-chat{order:2!important;overscroll-behavior:contain;scrollbar-gutter:stable;flex:1 1 auto!important;min-height:0!important}
    .aafiya-guide-quick{order:3!important}
    .aafiya-guide-options{order:4!important}
    .aafiya-guide-footer{order:5!important}
    .aafiya-guide-form{order:6!important;position:relative!important;z-index:2;margin-top:auto!important}
    .aafiya-guide-panel{isolation:isolate}
    .aafiya-guide-footer{color:#203b2c!important;font-size:11.5px!important}
    .aafiya-guide-mode,.aafiya-guide-consent{color:#31533d!important}
    .aafiya-guide-chat{overscroll-behavior:contain;scrollbar-gutter:stable}
    .aafiya-guide-quick[hidden]{display:none!important}
    .aafiya-guide-form textarea{overflow-y:auto!important}
    .aafiya-guide-msg.typing:after{content:' ';display:inline-block;width:5px;height:5px;margin-inline-start:5px;border-radius:50%;background:#38664a;box-shadow:8px 0 #38664a,16px 0 #38664a;animation:aafiyaTyping 1s infinite ease-in-out}
    @keyframes aafiyaTyping{0%,80%,100%{opacity:.35;transform:translateY(0)}40%{opacity:1;transform:translateY(-2px)}}
    @media(max-width:520px){.aafiya-guide-launcher{right:14px!important;left:auto!important;inset-inline-end:auto!important;bottom:max(14px,env(safe-area-inset-bottom))!important;z-index:2147482999!important}.aafiya-guide-panel{inset:0!important;left:0!important;right:0!important;inset-inline:0!important;width:auto!important;max-width:none!important;height:100dvh!important;max-height:100dvh!important;min-height:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;padding-bottom:env(safe-area-inset-bottom)!important}.aafiya-guide-header{min-height:68px!important;padding-top:max(12px,env(safe-area-inset-top))!important}.aafiya-guide-chat{padding:14px 12px 10px!important}.aafiya-guide-msg{max-width:92%!important;font-size:14px!important}.aafiya-guide-quick{max-height:118px!important;padding:8px 12px 10px!important}.aafiya-guide-form{padding-inline:10px!important}.aafiya-guide-footer{padding-bottom:max(10px,env(safe-area-inset-bottom))!important}}
    @media(min-width:521px){.aafiya-guide-backdrop{display:block}}
    @media(max-height:560px) and (min-width:521px){.aafiya-guide-panel{height:calc(100dvh - 20px)!important;bottom:10px!important}.aafiya-guide-header{min-height:54px!important;padding:8px 12px!important}.aafiya-guide-options{padding-block:4px!important}.aafiya-guide-footer{padding-block:3px 6px!important}.aafiya-guide-form{padding:7px 10px!important}.aafiya-guide-form textarea{min-height:40px!important}}
    @media(prefers-reduced-motion:reduce){.aafiya-guide-msg.typing:after{animation:none}}
  `;
  document.head.appendChild(style);

  function currentUiLang() {
    return (document.documentElement.lang || 'ar').toLowerCase().indexOf('en') === 0 ? 'en' : 'ar';
  }
  function uiText() { return currentUiLang() === 'en' ? TXT.en : TXT.ar; }

  function updateUi() {
    var t=uiText();
    root.querySelector('.aafiya-guide-launcher-label').textContent=t.launcher;
    root.querySelector('.aafiya-guide-title').textContent=t.title;
    root.querySelector('.aafiya-guide-subtitle').textContent=t.subtitle;
    root.querySelector('.aafiya-guide-notice').textContent=t.intro;
    input.placeholder=t.placeholder;
    root.querySelector('.aafiya-guide-send').textContent=t.send;
    root.querySelector('.aafiya-guide-close').setAttribute('aria-label',t.close);
    root.querySelector('.aafiya-guide-clear').setAttribute('aria-label',t.clear);
    root.querySelector('.aafiya-guide-consent-text').textContent=t.cloudConsent;
    consent.disabled=!API_ENDPOINT;
    root.querySelector('.aafiya-guide-options').hidden=!API_ENDPOINT;
    root.querySelector('.aafiya-guide-mode').textContent=API_ENDPOINT ? t.localMode+' '+t.cloudReady : t.localMode;
    var footer=root.querySelector('.aafiya-guide-footer');
    footer.textContent=t.privacy+' '+t.disclaimer+' ';
    if(!API_ENDPOINT){
      var modeNote=el('span','aafiya-guide-mode-visible',currentUiLang()==='en'?'Local guidance mode · No cloud messages are sent.':'وضع التوجيه المحلي · لا تُرسل الرسائل إلى خدمة سحابية.');
      footer.appendChild(modeNote);
      footer.appendChild(document.createTextNode(' '));
    }
    var policyLink=el('a','aafiya-guide-privacy',currentUiLang()==='en'?'Privacy notice':'سياسة الخصوصية');
    policyLink.href='./Aafiya_Privacy.html';
    policyLink.setAttribute('aria-label',currentUiLang()==='en'?'Read Aafiya privacy notice':'اقرأ سياسة خصوصية عافية');
    footer.appendChild(policyLink);
    root.querySelector('.aafiya-guide-sr').textContent=currentUiLang()==='en'?'Message':'رسالتك';
    buildQuickPrompts();
  }

  function buildQuickPrompts() {
    var isEn=currentUiLang()==='en';
    quick.textContent='';
    quick.hidden = CHAT_HISTORY.length > 0;
    var prompts=isEn ? [
      'I feel anxious and overthink everything',
      'I’m worried about my child’s development',
      'I keep returning to a behaviour I want to stop',
      'I’m struggling with trust and boundaries in my relationship',
      'My emotions feel intense and hard to regulate'
    ] : [
      'قلق وتفكير زيادة',
      'قلقان على نمو طفلي',
      'كل شوية برجع لسلوك عايز أبطله',
      'عندي مشكلة ثقة وحدود في علاقتي',
      'مشاعري قوية ومش بعرف أنظمها'
    ];
    prompts.forEach(function(p){var b=el('button','',p);b.type='button';b.addEventListener('click',function(){input.value=p;submitMessage(p);});quick.appendChild(b);});
  }

  function appendMessage(role, text, extra) {
    var msg=el('div','aafiya-guide-msg '+(role==='user'?'user':'assistant'));
    msg.textContent=text;
    chat.appendChild(msg);
    if(extra && extra.routes && extra.routes.length) {
      var list=el('div','aafiya-guide-route-list');
      extra.routes.forEach(function(r){
        var link=el('a','aafiya-guide-route');link.href=ROUTES[r.id].file;
        var strong=el('strong','',extra.lang==='en'?ROUTES[r.id].en:ROUTES[r.id].ar);
        var span=el('span','',extra.lang==='en'?ROUTES[r.id].summaryEn:ROUTES[r.id].summaryAr);
        link.appendChild(strong);link.appendChild(span);list.appendChild(link);
      });
      msg.appendChild(list);
    }
    if(extra && extra.snippets && extra.snippets.length) {
      var details=el('details','aafiya-guide-snippets');
      details.appendChild(el('summary','',localized(extra.lang).sources));
      extra.snippets.forEach(function(s){details.appendChild(el('p','',s.text));});
      msg.appendChild(details);
    }
    chat.scrollTop=chat.scrollHeight;
    return msg;
  }

  function showThinking(lang) {
    if (busyNode) busyNode.remove();
    busyNode=appendMessage('assistant',localized(lang).thinking);
    busyNode.classList.add('typing');
    busyNode.setAttribute('role','status');
  }
  function hideThinking(){if(busyNode){busyNode.remove();busyNode=null;}}

  function maybeLoadKnowledge() {
    if (KB) return Promise.resolve(KB);
    return fetch('./AAFIYA_Knowledge.json', {cache:'no-cache'})
      .then(function(r){if(!r.ok)throw new Error('knowledge file unavailable');return r.json();})
      .then(function(data){KB=data;return KB;})
      .catch(function(){KB=null;return null;});
  }

  function localResponse(text, lang, ranked, snippets) {
    var t=localized(lang);
    if (isChildRisk(text)) return {text:t.childEmergency, routes:[], snippets:[]};
    if (isRelationshipDanger(text)) return {text:t.relationshipSafety, routes:[], snippets:[]};
    if (!ranked.length) return {text:t.noMatch, routes:[], snippets:[]};
    var routeText;
    if(lang==='en') {
      routeText='From what you described, '+(ranked.length>1?'these pathways may be the closest fit:':'this may be the closest pathway:')+'\n\n'+t.notDiagnosis;
    } else if(lang==='fusha') {
      routeText='وفقًا لما وصفته، قد يكون هذا المسار هو الأقرب لاحتياجك'+(ranked.length>1?'، وقد يفيدك الاطلاع على المسار الثاني أيضًا.':'')+'\n\n'+t.notDiagnosis;
    } else {
      routeText='من اللي وصفته، ده ممكن يكون أقرب مسار تبدأ منه'+(ranked.length>1?'، وممكن كمان تستفيد من المسار التاني.':'')+'\n\n'+t.notDiagnosis;
    }
    return {text:routeText, routes:ranked, snippets:snippets};
  }

  function callRemote(text, lang, ranked, snippets) {
    var history=CHAT_HISTORY.slice(0,-1).slice(-6).map(function(m){return {role:m.role,content:m.content.slice(0,1600)};});
    return fetch(API_ENDPOINT, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        message:text,
        language:lang,
        responseStyle:RESPONSE_STYLE || 'auto',
        suggestedRoutes:ranked.map(function(r){return {id:r.id,score:r.score};}),
        context:snippets.slice(0,5).map(function(s){return {platform:s.platform,source:s.source,text:s.text.slice(0,1200)};}),
        history:history
      })
    }).then(function(r){
      if(!r.ok) return r.json().catch(function(){return {};}).then(function(body){throw new Error(body.error||'AI service error');});
      return r.json();
    }).then(function(data){
      if(!data || typeof data.reply!=='string' || !data.reply.trim()) throw new Error('Empty AI reply');
      return data.reply.trim();
    });
  }

  function submitMessage(forcedText) {
    var text=String(forcedText !== undefined ? forcedText : input.value).trim();
    if(!text || IS_SENDING) return;
    chat.classList.remove('welcome');
    if(text.length>MAX_INPUT) text=text.slice(0,MAX_INPUT);
    if(!panel.hidden) input.value='';
    var detected=detectLanguage(text);
    var styleRequest=detectResponseStyle(text);
    if(styleRequest) RESPONSE_STYLE=styleRequest;
    var lang=replyLanguage(detected);
    appendMessage('user',text);
    // Quick prompts are a welcome-screen aid, not part of the ongoing conversation.
    quick.hidden=true;
    CHAT_HISTORY.push({role:'user',content:text});
    if(CHAT_HISTORY.length>10) CHAT_HISTORY=CHAT_HISTORY.slice(-10);
    IS_SENDING=true;
    root.querySelector('.aafiya-guide-send').disabled=true;
    showThinking(lang);

    var crisis=hasActiveCrisis(text);
    var childRisk=isChildRisk(text);
    var relationshipRisk=isRelationshipDanger(text);
    var priorRisk=CHAT_HISTORY.some(function(m){return m.role==='user' && (hasActiveCrisis(m.content)||isChildRisk(m.content)||isRelationshipDanger(m.content));});
    if(crisis||childRisk||relationshipRisk||priorRisk) REMOTE_BLOCKED=true;
    var ranked=scoreRoutes(text);
    var routeIds=ranked.map(function(r){return r.id;});
    if(childRisk && routeIds.indexOf('family')===-1) routeIds.unshift('family');
    if(relationshipRisk && routeIds.indexOf('relationships')===-1) routeIds.unshift('relationships');

    // A pure tone/language preference is handled immediately without loading the knowledge index.
    if(styleRequest && !crisis && !childRisk && !relationshipRisk && !ranked.length) {
      var acknowledgement=styleConfirmation(styleRequest,lang);
      hideThinking();
      appendMessage('assistant',acknowledgement,{routes:[],snippets:[],lang:lang});
      CHAT_HISTORY.push({role:'assistant',content:acknowledgement});
      if(CHAT_HISTORY.length>10) CHAT_HISTORY=CHAT_HISTORY.slice(-10);
      IS_SENDING=false;
      root.querySelector('.aafiya-guide-send').disabled=false;
      input.focus();
      return;
    }

    maybeLoadKnowledge().then(function(){
      var snippets=findSnippets(text,routeIds,4,lang);
      if(crisis) {
        var crisisText=localized(lang).emergency+'\n\n'+localized(lang).crisisAsk;
        return {text:crisisText,routes:[],snippets:[],lang:lang};
      }
      // A request to change tone is handled locally and never requires a topic match.
      if(styleRequest) {
        var confirmation=styleConfirmation(styleRequest,lang);
        if(!ranked.length) return {text:confirmation,routes:[],snippets:[],lang:lang};
        var styled=localResponse(text,lang,ranked,snippets);
        styled.text=confirmation+'\n\n'+styled.text;styled.lang=lang;return styled;
      }
      // High-risk child/relationship disclosures stay local even when cloud consent is enabled.
      if(childRisk || relationshipRisk || REMOTE_BLOCKED) {
        var safetyResult=localResponse(text,lang,ranked,snippets);
        safetyResult.lang=lang;
        return safetyResult;
      }
      if(consent.checked && API_ENDPOINT && !REMOTE_BLOCKED) {
        return callRemote(text,lang,ranked,snippets).then(function(reply){return {text:reply,routes:ranked,snippets:snippets,lang:lang};})
          .catch(function(){var local=localResponse(text,lang,ranked,snippets);local.text=localized(lang).fallback+'\n\n'+local.text;local.lang=lang;return local;});
      }
      var local=localResponse(text,lang,ranked,snippets);local.lang=lang;return local;
    }).then(function(result){
      hideThinking();
      appendMessage('assistant',result.text,{routes:result.routes,snippets:result.snippets,lang:result.lang||lang});
      CHAT_HISTORY.push({role:'assistant',content:result.text});
      if(CHAT_HISTORY.length>10) CHAT_HISTORY=CHAT_HISTORY.slice(-10);
    }).catch(function(){
      hideThinking();
      var local=localResponse(text,lang,ranked,[]);
      appendMessage('assistant',local.text,{routes:local.routes,snippets:[],lang:lang});
    }).finally(function(){IS_SENDING=false;root.querySelector('.aafiya-guide-send').disabled=false;input.focus();});
  }

  function setPanelOpen(open) {
    panel.hidden=!open;
    backdrop.hidden=!open;
    launcher.setAttribute('aria-expanded',String(open));
    launcher.style.visibility=open?'hidden':'';
    if(open){
      if(!bodyScrollLocked){priorBodyOverflow=document.body.style.overflow;bodyScrollLocked=true;}
      document.body.style.overflow='hidden';
      if(!chat.querySelector('.aafiya-guide-msg')){var t=uiText();appendMessage('assistant',t.intro);}
      chat.appendChild(quick);
      chat.classList.toggle('welcome',CHAT_HISTORY.length===0);
      quick.hidden=CHAT_HISTORY.length>0;
      window.requestAnimationFrame(function(){input.focus();chat.scrollTop=chat.scrollHeight;});
    } else {
      if(bodyScrollLocked){document.body.style.overflow=priorBodyOverflow;bodyScrollLocked=false;}
      launcher.focus();
    }
  }
  launcher.addEventListener('click',function(){setPanelOpen(panel.hidden);});
  root.querySelector('.aafiya-guide-close').addEventListener('click',function(){setPanelOpen(false);});
  backdrop.addEventListener('click',function(){setPanelOpen(false);});
  root.querySelector('.aafiya-guide-clear').addEventListener('click',function(){
    chat.textContent='';CHAT_HISTORY=[];RESPONSE_STYLE='';REMOTE_BLOCKED=false;consent.checked=false;quick.hidden=false;var t=uiText();appendMessage('assistant',t.intro);chat.appendChild(quick);chat.classList.add('welcome');buildQuickPrompts();input.focus();
  });
  input.addEventListener('input',function(){input.style.height='auto';input.style.height=Math.min(input.scrollHeight,132)+'px';});
  form.addEventListener('submit',function(event){event.preventDefault();submitMessage();});
  input.addEventListener('keydown',function(event){if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();submitMessage();}});
  document.addEventListener('keydown',function(event){if(event.key==='Escape'&&!panel.hidden)setPanelOpen(false);});

  var languageObserver=new MutationObserver(function(records){
    if(records.some(function(r){return r.attributeName==='lang';})) updateUi();
  });
  languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  updateUi();
})();
