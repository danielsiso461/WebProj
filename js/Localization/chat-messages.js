window.SWBOT = window.SWBOT || {};

SWBOT.messages = SWBOT.messages || {};
Object.assign(SWBOT.messages, {
  'chat.title': ['צ׳אט SW-BOT', 'محادثة SW-BOT', 'SW-BOT Chat'],
  'chat.history': ['היסטוריית שיחה', 'سجل المحادثة', 'Chat history'],
  'chat.you': ['ההודעה שלך', 'رسالتك', 'Your message'],
  'chat.responseOptions': ['אפשרויות מענה', 'خيارات الإجابة', 'Response options'],
  'chat.input': ['הודעה לבוט', 'رسالة إلى المساعد', 'Message to the assistant'],
  'chat.placeholder': [
    'כתבו שאלה על קורסים או לימודים…',
    'اكتب سؤالًا عن المساقات أو الدراسة…',
    'Ask about courses or your studies…',
  ],
  'chat.send': ['שלח', 'إرسال', 'Send'],
  'chat.welcome': [
    'שלום! אפשר להוסיף ולהסיר קורסים, לבדוק את הממוצע המשוקלל ולקבל תשובות לשאלות נפוצות.',
    'مرحبًا! يمكنك إضافة المساقات وإزالتها، والتحقق من معدلك المرجّح، والحصول على إجابات عن الأسئلة الشائعة.',
    'Hello! You can add or remove courses, check your weighted average, and get answers to common questions.',
  ],
  'chat.aiOptIn': ['הוספת הסבר מ-Gemini לקורסים שנמצאו', 'إضافة شرح من Gemini للمساقات التي تم العثور عليها', 'Add a Gemini explanation for matching courses'],
  'chat.aiPrivacy': ['ל-Gemini נשלחים רק נתוני שנתון ציבוריים, סוג הבקשה והשפה. ההסבר אינו ייעוץ רשמי.', 'يُرسل إلى Gemini فقط نوع الطلب واللغة وبيانات الدليل الأكاديمي العامة. الشرح ليس استشارة رسمية.', 'Gemini receives only public catalog facts, the request type, and language. Its explanation is not official advice.'],
  'chat.aiPending': ['Gemini מכין הסבר…', 'يعدّ Gemini شرحًا…', 'Gemini is preparing an explanation…'],
  'chat.aiUnavailable': ['הסבר Gemini לא זמין כרגע. אפשר להמשיך עם המענה המקומי.', 'شرح Gemini غير متاح الآن. يمكنك المتابعة باستخدام الإجابة المحلية.', 'The Gemini explanation is unavailable. You can continue with the local answer.'],
  'chat.aiMode': ['הסבר שנוצר באמצעות Gemini', 'شرح مولّد بواسطة Gemini', 'Gemini-generated explanation'],
  'chat.aiSources': ['מקורות בשנתון:', 'مصادر في الدليل الأكاديمي:', 'Catalog sources:'],
  'chat.localMode': ['מענה מקומי מנתוני השנתון', 'إجابة محلية من بيانات الدليل الأكاديمي', 'Local answer from catalog data'],
  'chat.ruleMode': ['מענה מבוסס כללים', 'إجابة قائمة على قواعد', 'Rule-based answer'],
  'chat.feedbackThanks': ['תודה על המשוב', 'شكرًا على ملاحظاتك', 'Thank you for your feedback'],
  'chat.helpful': ['התשובה עזרה', 'كانت الإجابة مفيدة', 'The answer was helpful'],
  'chat.notHelpful': ['התשובה לא עזרה', 'لم تكن الإجابة مفيدة', 'The answer was not helpful'],
  'chat.sampleAnswer': ['תשובה ממאגר ההדגמה', 'إجابة من المحتوى التجريبي', 'Answer from the sample content'],
  'chat.answer.courseNotFound': ['לא מצאתי קורס בשם „{query}“', 'لم أجد مساقًا باسم «{query}»', 'I couldn’t find a course named “{query}”'],
  'chat.answer.courseAdded': ['הוספתי את {course} לרשימת התכנון. אפשר לבחור קבוצה במערכת השעות.', 'أضفتُ {course} إلى قائمة التخطيط. يمكنك اختيار شعبة في الجدول.', 'I added {course} to your planning list. Choose a group in the timetable.'],
  'chat.answer.courseRemoved': ['הסרתי את {course} מהמערכת', 'أزلتُ {course} من الجدول', 'I removed {course} from your timetable'],
  'chat.answer.noGrades': ['אין ציונים להצגה עדיין', 'لا توجد علامات لعرضها بعد', 'There are no grades to display yet'],
  'chat.answer.average': ['הממוצע המשוקלל שלך הוא {average}', 'معدلك المرجّح هو {average}', 'Your weighted average is {average}'],
  'chat.answer.help': [
    'אפשר לנסות: „הוסף קורס <שם>“, „הסר קורס <שם>“, או „מה הממוצע שלי“.',
    'جرّب: «أضف مساق <الاسم>» أو «احذف مساق <الاسم>» أو «ما معدلي؟».',
    'Try “add course <name>”, “remove course <name>”, or “what is my average?”.',
  ],
  'chat.answer.error': ['לא ניתן היה להשיב כרגע. אפשר לנסות שוב.', 'تعذّر الرد الآن. يمكنك المحاولة مرة أخرى.', 'The assistant couldn’t reply right now. Please try again.'],
});
