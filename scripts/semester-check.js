import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {planningAvailability,validatePlanningConfig} from '../public/planning.js';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args=process.argv.slice(2);
const option=name=>args[args.indexOf(name)+1];
const programId=args.includes('--program')?option('--program'):null;
const entryYear=args.includes('--entry-year')?option('--entry-year'):null;
const academicYear=args.includes('--academic-year')?option('--academic-year'):entryYear;
const semester=Number(args.includes('--semester')?option('--semester'):1);
const load=async file=>JSON.parse(await readFile(path.join(root,file),'utf8'));
const registry=await load('data/programs.json');
const program=registry.programs.find(p=>p.id===programId);
if(!program?.entryYears.some(y=>y.year===entryYear)||![1,2].includes(semester)){
 console.error('Usage: npm run semester:check -- --program <registered-id> --entry-year YYYY-YYYY --academic-year YYYY-YYYY --semester 1|2');
 process.exitCode=1;
}else{
 const bundle=await load(`data/programs/${program.id}/${entryYear}.json`);
 const config=validatePlanningConfig(await load('data/planning-windows.json'));
 const availability=planningAvailability(bundle.academic,{academicYear,semester},config);
 console.log(JSON.stringify({program:program.name,programId,entryYear,academicYear,semester,checkedAt:new Date().toISOString(),informationAndChatAvailable:true,planning:availability,courseRecords:bundle.academic.courses.length,unresolvedPrerequisites:bundle.academic.courses.filter(c=>c.prerequisites===null).length,sourceUrl:bundle.academic.sourceUrl,nextSteps:['בדיקת מקורות ציבוריים באמצעות sources:refresh; אין עקיפת חסימה.','בדיקת נתוני התואר והשנתון לפני שינוי הקבצים.','הזנת חלון הכנה ומועד רישום רק עם מקור רשמי ותאריך אימות.','בדיקת קבוצות רישום מלאות ושעות מתאימות לסמסטר.']},null,2));
 if(!availability.enabled)process.exitCode=2;
}
