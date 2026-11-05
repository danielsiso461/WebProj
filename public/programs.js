// All program-specific facts are merged only after an explicit matching selection.
export function combineKnowledge(shared,specific,programId,entryYear){
 if(specific&&(specific.programId!==programId||specific.entryYear!==entryYear))throw Error('מאגר הידע אינו תואם לתואר ולשנתון שנבחרו');
 return {...shared,categories:[...shared.categories,...(specific?.categories||[])]};
}
export function checkProgramImport(academic,programId,entryYear){
 if(!programId)throw Error('יש לבחור תואר ושנתון לפני טעינה');
 if(academic.programId!==programId||academic.curriculumYear!==entryYear)throw Error('הקובץ אינו שייך לתואר ולשנתון שנבחרו');
 return academic;
}
