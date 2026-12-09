window.SWBOT = window.SWBOT || {};

SWBOT.messages = SWBOT.messages || {};
Object.assign(SWBOT.messages, {
  'chat.title': ['צ׳אט SW-BOT', 'محادثة SW-BOT', 'SW-BOT Chat'],
  'chat.history': ['היסטוריית שיחה', 'سجل المحادثة', 'Chat history'],
  'chat.input': ['הודעה לבוט', 'رسالة إلى المساعد', 'Message to the assistant'],
  'chat.placeholder': [
    'למשל: הוסף קורס מבוא למדעי המחשב',
    'مثال: أضف مساق مقدمة في علوم الحاسوب',
    'For example: Add course Introduction to Computer Science',
  ],
  'chat.send': ['שלח', 'إرسال', 'Send'],
  'chat.welcome': [
    'שלום! אפשר להוסיף ולהסיר קורסים, לבדוק את הממוצע המשוקלל ולקבל תשובות לשאלות נפוצות.',
    'مرحبًا! يمكنك إضافة المساقات وإزالتها، والتحقق من معدلك المرجّح، والحصول على إجابات عن الأسئلة الشائعة.',
    'Hello! You can add or remove courses, check your weighted average, and get answers to common questions.',
  ],
  'chat.feedbackThanks': ['תודה על המשוב', 'شكرًا على ملاحظاتك', 'Thank you for your feedback'],
  'chat.helpful': ['התשובה עזרה', 'كانت الإجابة مفيدة', 'The answer was helpful'],
  'chat.notHelpful': ['התשובה לא עזרה', 'لم تكن الإجابة مفيدة', 'The answer was not helpful'],
  'chat.sampleAnswer': ['תשובה ממאגר ההדגמה', 'إجابة من المحتوى التجريبي', 'Answer from the sample content'],
  'chat.answer.courseNotFound': ['לא מצאתי קורס בשם „{query}“', 'لم أجد مساقًا باسم «{query}»', 'I couldn’t find a course named “{query}”'],
  'chat.answer.courseAdded': ['הוספתי את {course} למערכת', 'أضفتُ {course} إلى الجدول', 'I added {course} to your timetable'],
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
