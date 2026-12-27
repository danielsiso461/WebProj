const messages = {
    'progress.title': ['התקדמות אקדמית', 'التقدّم الأكاديمي', 'Academic progress'],
    'progress.note': [
        'הזינו תוצאות שתרצו להביא בחשבון. בחירה לממוצע או למערכת אינה מעידה שקורס הושלם.',
        'أدخِل النتائج التي تريد أخذها في الحسبان. اختيار مساق للمعدل أو للجدول لا يعني أنك أنهيته.',
        'Record the results you want to use. Selecting a course for grades or scheduling does not mark it as completed.',
    ],
    'progress.courseCode': ['קוד הקורס', 'رمز المساق', 'Course code'],
    'progress.result': ['תוצאה', 'النتيجة', 'Result'],
    'progress.status.completed': [
        'הושלם, תוצאה לא צוינה',
        'أُنجز، والنتيجة غير محدّدة',
        'Completed, result unspecified',
    ],
    'progress.status.passed': ['עברתי', 'نجحت', 'Passed'],
    'progress.status.failed': ['לא עברתי', 'لم أنجح', 'Failed'],
    'progress.saveResult': ['שמירת תוצאה', 'حفظ النتيجة', 'Save result'],
    'progress.saved': ['הפרטים נשמרו', 'تم حفظ البيانات', 'Details saved'],
    'progress.empty': [
        'טרם הוזנו תוצאות של קורסים.',
        'لم تُضَف نتائج للمساقات بعد.',
        'No course results recorded yet.',
    ],
    'progress.remove': ['הסרה', 'إزالة', 'Remove'],
    'progress.removeCourse': [
        'הסרת תוצאת קורס {code}',
        'إزالة نتيجة المساق {code}',
        'Remove result for course {code}',
    ],
    'progress.invalidCourse': [
        'יש להזין קוד קורס בן 4–8 ספרות ולבחור תוצאה.',
        'أدخِل رمز مساق يتكوّن من 4 إلى 8 أرقام، واختر نتيجة.',
        'Enter a 4–8 digit course code and select a result.',
    ],
    'progress.preferences': ['העדפות להמלצות', 'تفضيلات التوصيات', 'Recommendation preferences'],
    'progress.year': ['מהדורת שנתון', 'إصدار دليل الدراسة', 'Catalog edition'],
    'progress.latestYear': ['השנתון האחרון הזמין', 'أحدث دليل متاح', 'Latest available catalog'],
    'progress.workload': [
        'יעד נקודות זכות (אופציונלי)',
        'العدد المستهدف من الساعات المعتمدة (اختياري)',
        'Target credits (optional)',
    ],
    'progress.partialCredits': [
        '{credits} נקודות ידועות ונתונים חסרים',
        '{credits} ساعات معتمدة معلومة مع وجود بيانات ناقصة',
        '{credits} known credits plus unknown values',
    ],
    'progress.interest': [
        'נושא עניין, למשל בינה מלאכותית (אופציונלי)',
        'موضوع اهتمام، مثل الذكاء الاصطناعي (اختياري)',
        'Area of interest, such as artificial intelligence (optional)',
    ],
    'progress.savePreferences': ['שמירת העדפות', 'حفظ التفضيلات', 'Save preferences'],
    'progress.invalidPreferences': [
        'הזינו יעד גדול מאפס ועד 60 נקודות זכות, או השאירו את השדה ריק.',
        'أدخِل عددًا أكبر من صفر وحتى 60 ساعة معتمدة، أو اترك الحقل فارغًا.',
        'Enter a target above zero and up to 60 credits, or leave the field blank.',
    ],
    'recommend.scope': [
        'אפשר להתאים הצעות לפי מחלקה וסמסטר בפרופיל הסטודנט.',
        'يمكن تخصيص الاقتراحات بحسب القسم والفصل الدراسي في ملف الطالب.',
        'Add a department and semester to your student profile for tailored suggestions.',
    ],
    'recommend.askDepartment': [
        'בחרו מחלקה בהגדרות השיחה כדי לקבל המלצות מהשנתון המתאים.',
        'اختر القسم في إعدادات المحادثة للحصول على اقتراحات من الدليل المناسب.',
        'Select a department in the chat settings to use its curriculum.',
    ],
    'recommend.askCourse': [
        'לאיזה קורס התכוונת? אפשר לציין את השם או הקוד כפי שהוא מופיע בקטלוג.',
        'ما المساق المقصود؟ اذكر الاسم أو الرمز كما يظهر في الفهرس.',
        'Which course do you mean? Include its name or code as shown in the catalog.',
    ],
    'recommend.askFailedCourse': [
        'איזה קורס לא עברת? כתבו את שם הקורס או את הקוד שלו כדי שאוכל לבדוק את ההשפעה על ההמלצות.',
        'ما المساق الذي لم تنجح فيه؟ اذكر اسم المساق أو رمزه لأتحقّق من أثره على الاقتراحات.',
        'Which course did you not pass? Give its name or code so I can check how it affects your recommendations.',
    ],
    'recommend.askPassedCourse': [
        'איזה קורס עברת? כתבו את שם הקורס או את הקוד שלו כדי שאוכל לבדוק את ההשפעה על ההמלצות.',
        'ما المساق الذي نجحت فيه؟ اذكر اسم المساق أو رمزه لأتحقّق من أثره على الاقتراحات.',
        'Which course did you pass? Give its name or code so I can check how it affects your recommendations.',
    ],
    'recommend.askComparison': [
        'אילו שני קורסים תרצו להשוות? ציינו את הקודים או השמות המלאים בקטלוג.',
        'أيّ مساقَين تريد مقارنتهما؟ اذكر الرمزين أو الاسمَين الكاملَين كما يظهران في الفهرس.',
        'Which courses would you like to compare? Include their catalog codes or full names.',
    ],
    'recommend.askSemester': [
        'לאיזה סמסטר לתכנן? ציינו מספר סמסטר בתכנית הלימודים, למשל סמסטר 2.',
        'لأي فصل تريد التخطيط؟ اذكر رقم فصل في الخطة الدراسية، مثل الفصل ٢.',
        'Which semester are you planning for? Enter a semester number from the curriculum, such as semester 2.',
    ],
    'recommend.noCatalog': [
        'אין בקטלוג המקומי נתוני שנתון רשמיים מאומתים למחלקה ולמהדורה שנבחרו.',
        'لا توجد بيانات موثّقة من دليل الدراسة الرسمي للقسم والإصدار المحدّدَين في الفهرس المحلي.',
        'The local catalog has no verified official curriculum records for this department and edition.',
    ],
    'recommend.noMatches': [
        'לא נמצאו קורסים מתאימים בנתוני השנתון הזמינים. אפשר לבדוק סמסטר אחר או לעדכן את ההתקדמות בפרופיל.',
        'لم نجد مساقات مطابقة ضمن بيانات الدليل المتاحة. جرّب فصلًا آخر أو حدّث تقدّمك في الملف الشخصي.',
        'No courses matched the available curriculum records. Try another semester or update your progress in your profile.',
    ],
    'recommend.noWithinWorkload': [
        'לא נמצאו קורסים נוספים שמתאימים ליעד נקודות הזכות ולסמסטר שנבחרו.',
        'لم نجد مساقات إضافية تناسب عدد الساعات المعتمدة المستهدف والفصل المحدّد.',
        'No additional courses fit the credit target and selected semester.',
    ],
    'recommend.askCredits': [
        'מה יעד נקודות הזכות? הזינו מספר בין 0 ל־60, לא כולל אפס.',
        'كم ساعة معتمدة تريد؟ أدخِل عددًا أكبر من صفر وحتى 60.',
        'What is your target workload? Enter a number above zero and up to 60 credits.',
    ],
    'recommend.plan': [
        'הצעות מהשנתון {year} לסמסטר {semester}. יש לבדוק זכאות וזמינות מול המכללה.',
        'اقتراحات من دليل {year} للفصل الدراسي {semester}. تحقّق من الأهلية والتوافر لدى الكلية.',
        'Suggestions from the {year} curriculum for semester {semester}. Confirm eligibility and availability with the college.',
    ],
    'recommend.requiredPlan': [
        'קורסי חובה מהשנתון {year} עד לסמסטר {semester}, שטרם סומנו כקורסים שעברת או השלמת.',
        'مساقات إلزامية من دليل {year} حتى الفصل {semester} لم تسجّل أنك نجحت فيها أو أنهيتها.',
        'Required courses from the {year} curriculum through semester {semester} that you have yet to mark passed or completed.',
    ],
    'recommend.requiredForSemester': [
        'קורסי חובה לסמסטר {semester} לפי השנתון {year}.',
        'المساقات الإلزامية للفصل {semester} وفق دليل {year}.',
        'Required courses for semester {semester} in the {year} curriculum.',
    ],
    'recommend.workload': [
        'תקרת נקודות זכות של {credits}, כולל קורסים שכבר נוספו למערכת. הרשימה כוללת קורסים עם נקודות זכות ידועות.',
        'الحد الأقصى {credits} ساعة معتمدة، بما فيها المساقات المضافة إلى الجدول. تشمل القائمة مساقات ذات ساعات معتمدة معلومة.',
        'Credit limit of {credits}, including courses already in the timetable. The list includes courses with known credits.',
    ],
    'recommend.unknownScheduledCredits': [
        'לא ניתן לבדוק את תקרת נקודות הזכות כל עוד חסרים נתוני נקודות זכות לקורסים במערכת.',
        'يتعذّر التحقّق من الحد الأقصى للساعات المعتمدة ما دامت بيانات ساعات بعض مساقات الجدول ناقصة.',
        'The credit limit cannot be verified while timetable courses have missing credit values.',
    ],
    'recommend.course': [
        'דרישות הקורס כפי שהן מופיעות בנתוני השנתון {year}. כשמידע חסר, יש לאמת את הדרישות מול המכללה.',
        'متطلبات المساق بحسب بيانات دليل {year}. تحقّق من المتطلبات لدى الكلية إذا كانت المعلومات ناقصة.',
        'Course requirements from the {year} curriculum. Confirm missing requirements with the college.',
    ],
    'recommend.comparison': [
        'השוואת קורסים לפי נתוני השנתון {year}. זמינות הקורסים ועמידה בתנאי הרישום טעונות בדיקה מול המכללה.',
        'مقارنة المساقات بحسب بيانات دليل {year}. تحقّق لدى الكلية من توافر المساقات وشروط التسجيل.',
        'Course comparison from the {year} curriculum. Confirm availability and registration requirements with the college.',
    ],
    'recommend.scenario': [
        'הבדיקה מתייחסת לתרחיש ששאלת עליו בלבד. תוצאות הקורסים בפרופיל לא שונו.',
        'يتعلّق هذا الفحص بالسيناريو الذي سألت عنه فقط. لم تتغيّر نتائج المساقات في ملفك.',
        'This check uses the scenario you asked about. Your recorded course results are unchanged.',
    ],
    'recommend.reason': ['סיבת ההצעה', 'سبب الاقتراح', 'Suggestion rationale'],
    'recommend.reason.semester': [
        'מופיע בתכנית הלימודים לסמסטר שנבחר.',
        'مدرج في الخطة الدراسية للفصل المحدّد.',
        'Listed in the curriculum for the selected semester.',
    ],
    'recommend.reason.requiredCatalog': [
        'קורס חובה לפי השנתון.',
        'مساق إلزامي بحسب الدليل الأكاديمي.',
        'Required course in the catalog.',
    ],
    'recommend.reason.required': [
        'קורס חובה שעדיין לא סומן כהושלם.',
        'مساق إلزامي لم تسجّل إكماله بعد.',
        'Required course with no completed result recorded.',
    ],
    'recommend.reason.failed': [
        'אפשר לבדוק חזרה על הקורס שסומן כלא־עובר.',
        'يمكنك الاستفسار عن إعادة المساق الذي سجّلت أنك لم تنجح فيه.',
        'Consider retaking this course, which you recorded as failed.',
    ],
    'recommend.reason.interest': [
        'נמצאה התאמה לנושא העניין בשם או בתיאור הקורס.',
        'يطابق اسم المساق أو وصفه موضوع الاهتمام.',
        'The course name or description matches your interest.',
    ],
    'recommend.reason.course': [
        'קורס מהשנתון שביקשת לבדוק.',
        'مساق من الدليل طلبت التحقّق منه.',
        'Course you asked about from the curriculum.',
    ],
    'recommend.credits': ['נקודות זכות', 'الساعات المعتمدة', 'Credits'],
    'recommend.semester': ['סמסטר מומלץ', 'الفصل الموصى به', 'Recommended semester'],
    'recommend.type': ['סוג קורס', 'نوع المساق', 'Course type'],
    'recommend.type.required': ['חובה', 'إلزامي', 'Required'],
    'recommend.type.elective': ['בחירה', 'اختياري', 'Elective'],
    'recommend.prerequisites': ['דרישות קדם', 'متطلبات سابقة', 'Prerequisites'],
    'recommend.corequisites': ['דרישות במקביל', 'متطلبات متزامنة', 'Corequisites'],
    'recommend.originalRequirements': [
        'דרישות בנוסח המקור',
        'المتطلبات بصياغة المصدر',
        'Requirements in the original source',
    ],
    'recommend.unknown': ['לא אומת', 'غير متحقّق منه', 'Unverified'],
    'recommend.noRequirements': [
        'אין דרישות מתועדות',
        'لا توجد متطلبات موثّقة',
        'No documented requirements',
    ],
    'recommend.eligibility': ['בדיקת דרישות', 'التحقّق من المتطلبات', 'Requirements check'],
    'recommend.eligibility.eligible': [
        'הדרישות המתועדות תואמות להתקדמות ולהרכב התכנון.',
        'المتطلبات الموثّقة متوافقة مع نتائجك وخطتك.',
        'Documented requirements match your progress and plan.',
    ],
    'recommend.eligibility.blocked': [
        'חסרות דרישות שסומנו בשנתון.',
        'هناك متطلبات مدرجة في الدليل ولم تُستوفَ.',
        'Some documented requirements are unmet.',
    ],
    'recommend.eligibility.unknown': [
        'המידע הזמין אינו מספיק לקביעת זכאות.',
        'المعلومات المتاحة غير كافية لتحديد الأهلية.',
        'Available information is insufficient to determine eligibility.',
    ],
    'recommend.unmet': ['דרישות חסרות', 'المتطلبات غير المستوفاة', 'Unmet requirements'],
    'recommend.availability': ['זמינות בסמסטר', 'التوافر في الفصل', 'Term availability'],
    'recommend.availability.unverified': [
        'לא אומת שהקורס מוצע בסמסטר הנוכחי.',
        'لم يتم التحقّق من طرح المساق في الفصل الحالي.',
        'Offering in the current term is unverified.',
    ],
    'recommend.workloadUnknown': [
        'אי אפשר לאמת התאמה ליעד הנקודות.',
        'لا يمكن التحقّق من مطابقة العدد المستهدف.',
        'Fit within the credit target cannot be verified.',
    ],
    'recommend.gradeOnly': [
        'ברשימת הממוצע, ללא תוצאת קורס מסומנת.',
        'في قائمة المعدّل، من دون نتيجة مسجّلة للمساق.',
        'In the grade list, with no recorded course result.',
    ],
    'recommend.planned': [
        'כבר נוסף לתכנון המערכת.',
        'أُضيف سابقًا إلى خطة الجدول.',
        'Already in your timetable plan.',
    ],
    'recommend.source': [
        'שנתון רשמי (עותק שמור)',
        'دليل الدراسة الرسمي (نسخة محفوظة)',
        'Official curriculum (cached copy)',
    ],
    'recommend.sourceCurrent': ['שנתון רשמי', 'دليل الدراسة الرسمي', 'Official curriculum'],
    'recommend.details': ['פרטי הקורס', 'تفاصيل المساق', 'Course details'],
};
export function translateReply(lang, key, values = {}) {
    return (messages[key]?.[{ he: 0, ar: 1, en: 2 }[lang]] || key).replace(
        /\{(\w+)\}/g,
        (_, field) => values[field] ?? '—',
    );
}
